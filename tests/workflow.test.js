'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const W=new Proxy({}, {get:(_,key)=>require('../workflow')[key]});const C=require('../core');
const original=require('../data/cases')[0];
test('new investigation starts empty rather than cloning synthetic findings',()=>{const c=C.validateCase(W.createDraft('new-case','New investigation','Local public/synthetic review'));assert.equal(c.statements.length,0);assert.equal(c.sources.length,0);assert.deepEqual(C.compareCase(c),[]);assert.equal(W.progress(c,{},[]).next.view,'evidence');});
test('workflow stages derive from registered evidence, processing and review state',()=>{
 const draft=W.createDraft('new-case','New investigation','Local review');let p=W.progress(draft,{},[{status:'Registered'}]);assert.equal(p.next.action,'process');assert.equal(p.stages.processing,'Not processed');
 const c=C.validateCase(original);const f=C.compareCase(c);p=W.progress(c,{decisions:{}},[]);assert.equal(p.pending,f.length);assert.equal(p.next.view,'reviews');assert.equal(p.reportReady,false);
 const decisions=Object.fromEntries(f.map(x=>[x.id,'confirmed-difference']));p=W.progress(c,{decisions},[]);assert.equal(p.next.view,'reports');assert.equal(p.reportReady,true);
 p=W.progress(c,{decisions:{[f[0].id]:'needs-context'}},[]);assert.equal(p.context,1);assert.equal(p.reportReady,false);
});
test('navigation nests all analysis capabilities and maps legacy links without a second UI',()=>{
 assert.deepEqual(W.analysisViews,['comparison','timeline','relationships','coverage']);assert.equal(W.route('casework').workspace,'overview');assert.equal(W.route('timeline').workspace,'analysis');assert.equal(W.route('timeline').analysis,'timeline');assert.equal(W.route('interviews').workspace,'interviews');
});
