'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {caseFromRecordings} = require('../pipeline/build-case.cjs');
const {compareCase} = require('../core.js');
const example = () => ({dataset:'synthetic-showcase',id:'test-demo',title:'Demo',summary:'Synthetic cases only',
  recordings:['open','closed'].map(value=>({file:value+'.mp4',label:value,
    annotations:[{quote:'gate was '+value,event:'Delivery',property:'gate state',value}]}))});
const stub = name => ({schemaVersion:1,speaker:'Should never become authoritative',
  processing:{engine:'openai-whisper',version:'20250625',model:'tiny.en',language:'en',
    speakerMethod:'unattributed',duration:4,processedAt:'2026-12-02T00:00:00Z',
    inputSha256:'a'.repeat(64),audioSha256:'b'.repeat(64),modelSha256:'c'.repeat(64)},
  segments:[{text:'The gate was '+name.replace('.mp4','')+'.',start:1,end:3,cue:'00:01',
    claims:[{event:'Injected',property:'state',value:'ignored'}]}]});

test('creates a validated recording-backed case with source-linked human claims only',()=>{
  const item=caseFromRecordings(example(),x=>x,stub), [finding]=compareCase(item);
  assert.equal(compareCase(item).length,1);
  assert.deepEqual(finding.refs.map(r=>[r.sourceId,r.start,r.speaker,r.value]),[
    ['recording-1',1,'Unattributed speaker(s)','open'],['recording-2',1,'Unattributed speaker(s)','closed']]);
  assert.ok(item.statements.every(s=>s.segments[0].claims.length===1 && s.processing.inputSha256==='a'.repeat(64)));
});
test('transcription alone never invents comparison candidates',()=>{
  const spec=example();spec.recordings.forEach(r=>r.annotations=[]);
  assert.deepEqual(compareCase(caseFromRecordings(spec,x=>x,stub)),[]);
});
test('unmatched or ambiguous annotation fails before a case is emitted',()=>{
  const spec=example(); spec.recordings[0].annotations[0].quote='missing';
  assert.throws(()=>caseFromRecordings(spec,x=>x,stub),/match exactly one/);
  assert.throws(()=>caseFromRecordings(example(),x=>x,name=>{
    const r=stub(name);r.segments.push(r.segments[0]);return r;
  }),/match exactly one/);
});
test('unknown dataset, invalid ranges, and unavailable transcription are rejected',()=>{
  assert.throws(()=>caseFromRecordings({...example(),dataset:'real'},x=>x,stub),/synthetic/);
  assert.throws(()=>caseFromRecordings(example(),x=>x,()=>null),/No usable transcript/);
  assert.throws(()=>caseFromRecordings(example(),x=>x,name=>{
    const r=stub(name);r.segments[0].end=8;return r;
  }),/range/);
});
test('AWS prerecorded demo validates with job IDs and rejects tampered AWS provenance',()=>{
  const fs=require('node:fs');const {validateCase}=require('../core');
  const demo=JSON.parse(fs.readFileSync(require('node:path').join(__dirname,'../assets/aws-demo/case.json'),'utf8'));
  const result=validateCase(demo);
  assert.equal(compareCase(result).length,1);
  assert.ok(result.statements.every(s=>s.processing.engine==='amazon-transcribe' && s.processing.language==='en-US' && s.processing.jobId.startsWith('trustory-')));
  demo.statements[0].processing.jobId='invalid';
  assert.throws(()=>validateCase(demo),/AWS processing provenance/);
});
