'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const Charts=require('../charts');
const Core=require('../core');
const bundle=require('../assets/demo/replay.json');
const item=Core.validateCase(bundle.case);
test('chart inventory reflects the ten captured source formats without conflating audio, video or scans',()=>{
  const result=Charts.metrics([item],{},Core.compareCase);
  assert.deepEqual(result.formats,{Video:2,Audio:3,Documents:3,'Images / scans':2,Other:0});
  assert.equal(result.confidence.reduce((a,b)=>a+b,0),item.statements.flatMap(s=>s.segments).flatMap(g=>g.words||[]).length);
  const finding=Core.compareCase(item)[0];
  const reviewed=Charts.metrics([item],{[item.id]:{decisions:{[finding.id]:'needs-context'}}},Core.compareCase);
  assert.equal(reviewed.reviewed,1);assert.equal(reviewed.pending,result.pending-1);
});
test('empty charts do not imply 100 percent completion or measured transcription accuracy',()=>{
  const output=Charts.render([],{},()=>[]);
  assert.match(output,/No word confidence data/);assert.match(output,/not measured accuracy/);assert.doesNotMatch(output,/>100%</);
});
test('captured video, audio and handwriting-style extraction results match their actual source files',()=>{
  for(const [id,engine] of [['E01','amazon-transcribe'],['E03','amazon-transcribe'],['E09','amazon-textract']]){
    const source=bundle.items.find(i=>i.id===id),st=item.statements.find(s=>s.id===id);
    const bytes=fs.readFileSync(path.join(__dirname,'../assets/demo/evidence',source.file));
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),source.sha256);
    assert.equal(source.engine,engine);assert.ok(st.segments.length);
    if(engine==='amazon-transcribe'){assert.match(source.serviceJobId,/^trustory-/);assert.ok(st.segments.every(g=>Number.isFinite(g.start)&&g.end>=g.start));}
    else {assert.ok(st.segments.every(g=>g.cue.startsWith('Page ')));assert.ok(st.segments.some(g=>g.needsReview));}
  }
});

test('MP4 recording fallback uses original filename metadata, not the transcript display type',()=>{
  const sample=Core.validateCase(require('../assets/aws-demo/case.json'));
  const result=Charts.metrics([sample],{},Core.compareCase);
  assert.equal(result.formats.Video,2);assert.equal(result.formats.Documents,0);
});
