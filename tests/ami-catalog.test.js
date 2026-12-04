'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const crypto=require('node:crypto');
const Core=require('../core');
const folder=path.join(__dirname,'../assets/ami');
const code=fs.readFileSync(path.join(folder,'ten-cases.js'),'utf8');
function load(search){const s={URLSearchParams,location:{search},window:{TRUSTORY_CASES:[{id:'synthetic-fallback'}]}};vm.runInNewContext(code,s);return s.window;}
test('ten AMI cases use ten distinct meetings and real decoded WAV payloads, not empty headers',()=>{
 const cases=load('?workspace=ami-tests').TRUSTORY_CASES;
 assert.equal(cases.length,10);assert.equal(new Set(cases.map(c=>c.id)).size,10);
 let audio=0,video=0;const hashes=new Set();
 for(const item of cases){Core.validateCase(JSON.parse(JSON.stringify(item)));for(const media of item.meta.amiMedia){
  const bytes=fs.readFileSync(path.join(folder,media.file));assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),media.sha256);assert.ok(!hashes.has(media.sha256));hashes.add(media.sha256);
  const source=item.meta.extractions.find(e=>e.sourceId===media.statementId);assert.equal(source.sha256,media.sha256);assert.ok(fs.existsSync(path.join(folder,media.reference)));
  if(media.file.endsWith('.mp4')){video++;assert.ok(bytes.length>500000);continue;}
  audio++;assert.equal(bytes.toString('ascii',0,4),'RIFF');let at=12,rate=0,data;
  while(at+8<=bytes.length){const size=bytes.readUInt32LE(at+4),kind=bytes.toString('ascii',at,at+4);if(kind==='fmt ')rate=bytes.readUInt32LE(at+16);if(kind==='data'){assert.ok(size<=bytes.length-at-8);data=bytes.subarray(at+8,at+8+size);break;}at+=8+size+(size%2);}
  assert.ok(data&&rate&&data.length/rate>=59,'Decoded duration: '+media.file);let peak=0;for(let i=0;i<data.length-1;i+=2)peak=Math.max(peak,Math.abs(data.readInt16LE(i)));assert.ok(peak>300,'Non-silent speech: '+media.file);
 }}assert.equal(audio,20);assert.equal(video,1);
});
test('new meetings use human reference text without claiming AWS output or injecting reference claims',()=>{
 for(const item of load('?workspace=ami-tests').TRUSTORY_CASES.filter(c=>c.id.startsWith('ami-ES'))){
  assert.ok(item.statements.every(s=>/human reference/i.test(s.type)&&!s.processing&&s.segments.every(g=>!g.words&&g.claims.length===0)));
  assert.ok(!item.meta.awsComparison);
 }
});
test('invalid fresh-run links fail closed and valid links contain no reference transcript',()=>{
 for(const run of ['', '&run=invalid'])assert.equal(load('?workspace=ami-live&sample=ami-ES2002a'+run).TRUSTORY_CASES[0].id,'invalid-ami-link');
 const result=load('?workspace=ami-live&sample=ami-ES2002a&run=12345678-1234-1234-1234-123456789abc').TRUSTORY_CASES[0];assert.equal(result.statements.length,0);assert.equal(result.sources.length,0);assert.equal(result.meta.amiFreshSource,'ami-ES2002a');
});
