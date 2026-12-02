'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {transcriptSegments,ocrSegments,verifiedFindings,createProcessor} = require('../aws-processing');
const Core = require('../core');
const item = {id:'cloud-test',title:'Test case',kind:'Synthetic',summary:'Two statements',sources:[{id:'s1',title:'One',detail:'Synthetic'},{id:'s2',title:'Two',detail:'Synthetic'}],statements:[{id:'a',sourceId:'s1',label:'One',speaker:'Speaker A',type:'text',segments:[{start:0,cue:'Page 1',text:'The gate was open.',claims:[]}]},{id:'b',sourceId:'s2',label:'Two',speaker:'Speaker B',type:'text',segments:[{start:0,cue:'Page 2',text:'The gate was closed.',claims:[]}]}]};
const finding = {relation:'conflict',reason:'Gate state differs',refs:[{statementId:'a',segmentIndex:0,quote:'gate was open'},{statementId:'b',segmentIndex:0,quote:'gate was closed'}]};
test('Bedrock findings reject invented quotations, wrong sources and same-source comparisons',()=>{
  assert.equal(verifiedFindings({findings:[finding]},item).length,1);
  for(const ref of [{statementId:'a',segmentIndex:0,quote:'a red car'},{statementId:'missing',segmentIndex:0,quote:'gate was open'},{statementId:'a',segmentIndex:0,quote:'gate was open'}]){
    assert.throws(()=>verifiedFindings({findings:[{...finding,refs:[finding.refs[0],ref]}]},item));
  }
});
test('verified model results survive import/export and reviewer identifiers remain stable',()=>{
  const copy=Core.validateCase({...item,meta:{awsComparison:{findings:[finding]}}});
  const output=Core.compareCase(copy);
  assert.equal(output.length,1);assert.equal(output[0].refs[1].cue,'Page 2');
  assert.deepEqual(Core.compareCase(Core.validateCase(JSON.parse(JSON.stringify(copy)))),output);
  assert.throws(()=>Core.validateCase({...item,meta:{awsComparison:{findings:[{...finding,refs:[finding.refs[0],{...finding.refs[1],quote:'invented'}]}]}}}));
});
test('Transcribe output preserves time and speaker changes and joins punctuation',()=>{
  const results={results:{speaker_labels:{segments:[{items:[{start_time:'0.1',speaker_label:'spk_0'}]},{items:[{start_time:'1',speaker_label:'spk_1'}]}]},items:[{type:'pronunciation',start_time:'0.1',end_time:'0.4',alternatives:[{content:'Hello'}]},{type:'punctuation',alternatives:[{content:'.'}]},{type:'pronunciation',start_time:'1',end_time:'1.2',alternatives:[{content:'Yes'}]}]}};
  const output=transcriptSegments(results);assert.equal(output[0].text,'Hello.');assert.equal(output[1].speaker,'spk_1');assert.equal(output[1].start,1);
  assert.throws(()=>transcriptSegments({results:{items:[]}}));
});
test('OCR retains page and flags uncertain recognition',()=>{
  const result=ocrSegments([{BlockType:'LINE',Text:'Gate',Page:3,Confidence:72}]);
  assert.equal(result[0].cue,'Page 3');assert.equal(result[0].needsReview,true);
  const source=Core.validateCase({...item,statements:[{...item.statements[0],segments:result},item.statements[1]]});
  assert.equal(source.statements[0].segments[0].confidence,.72);
});
test('job admission is serialized and account errors are visible without leaking raw errors',async()=>{
  let release;const gate=new Promise(resolve=>release=resolve);
  const processor=createProcessor({verify:async()=>{},compare:async()=>{await gate;throw new Error('SECRET');}});
  const job=processor.start('compare',item);assert.throws(()=>processor.start('compare',item),/already running/);
  release();await new Promise(resolve=>setTimeout(resolve,40));
  assert.equal(processor.get(job.id).status,'failed');assert.doesNotMatch(processor.get(job.id).error,/SECRET/);
});
test('agreements persist in metadata without being counted as differences',()=>{
  const agreement={...finding,relation:'agreement',reason:'Both mention the gate'};
  const copy=Core.validateCase({...item,meta:{awsComparison:{findings:[finding,agreement]}}});
  assert.equal(copy.meta.awsComparison.findings.length,2);
  assert.equal(Core.compareCase(copy).length,1);
  assert.equal(Core.compareCase(copy)[0].relation,'conflict');
});

test('Transcribe words keep their recognition confidence and validate as case data',()=>{
  const out=transcriptSegments({results:{items:[
    {type:'pronunciation',start_time:'0.5',end_time:'0.9',alternatives:[{content:'Gate',confidence:'0.41'}]},
    {type:'pronunciation',start_time:'0.9',end_time:'1.2',alternatives:[{content:'open',confidence:'0.99'}]},
    {type:'punctuation',alternatives:[{content:'.'}]}]}});
  assert.deepEqual(out[0].words.map(w=>[w.text,w.probability]),[['Gate',.41],['open.',.99]]);
  const source=Core.validateCase({...item,statements:[{...item.statements[0],segments:out},item.statements[1]]});
  assert.equal(source.statements[0].segments[0].words[0].probability,.41);
});
test('an unverifiable model citation is rejected on its own, duplicates collapse, verified findings survive',()=>{
  const rejected=[];
  const bad={...finding,refs:[finding.refs[0],{statementId:'b',segmentIndex:0,quote:'a red car'}]};
  const out=verifiedFindings({findings:[finding,finding,bad,{relation:'conflict',reason:'three refs',refs:[finding.refs[0],finding.refs[1],finding.refs[1]]}]},item,rejected);
  assert.equal(out.length,1);
  assert.equal(rejected.duplicates,1);
  assert.equal(rejected.length,2);
  assert.match(rejected[0].problem,/absent/);
  assert.throws(()=>verifiedFindings({findings:[bad]},item),/absent/);
});
