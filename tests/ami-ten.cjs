'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.TRUSTORY_URL||'http://127.0.0.1:4174';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
 try{
  const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage();let paid=0;const errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.method()==='POST'&&r.url().includes('/api/aws/'))paid++;});
  await page.goto(base+'/index.html?workspace=ami-tests',{waitUntil:'networkidle'});
  const cases=await page.evaluate(()=>window.TruStory.state().cases.map(c=>({id:c.id,media:c.meta.amiMedia})));
  assert.equal(cases.length,10);assert.equal(new Set(cases.map(c=>c.id)).size,10);
  await page.evaluate(()=>window.TruStory.navigate('cases'));assert.equal(await page.locator('#caseTable tbody tr').count(),10);
  let count=0;
  for(const item of cases){
   await page.evaluate(id=>{const C=window.TruStory;C.selectCase(id);C.navigate('interviews');},item.id);
   await page.waitForFunction(id=>{const C=window.TruStory,c=C.state().cases.find(c=>c.id===id);return c.meta.amiMedia.every(a=>C.media(id,a.statementId));},item.id);
   for(const media of item.media){
    await page.locator(`[data-module-action="transcript"][data-statement="${media.statementId}"]`).click();
    await page.waitForSelector('#iwPlayer');await page.waitForFunction(()=>document.getElementById('iwPlayer').readyState>=1);
    const seconds=await page.locator('#iwPlayer').evaluate(p=>p.duration);assert.ok(Number.isFinite(seconds)&&seconds>=59,'decoded speech duration: '+media.file);
    await page.locator('#iwPlayer').evaluate(async p=>{p.currentTime=.2;await p.play();});await page.waitForFunction(()=>document.getElementById('iwPlayer').currentTime>.3);await page.locator('#iwPlayer').evaluate(p=>p.pause());count++;
   }
   console.log('Real media decoded and played: '+item.id);
  }
  assert.equal(count,21);
  const oldId=cases.at(-1).id;
  await page.evaluate(id=>{const C=window.TruStory;C.setNote(id,C.getCurrentCase().statements[0].id,'AMI ten-case review persisted',true);},oldId);
  await page.getByRole('button',{name:'Prepare fresh AMI transcription'}).click();
  await page.waitForURL(/workspace=ami-live/);
  await page.waitForFunction(()=>window.TruStory?.state().localEvidence.length===2);
  const fresh=await page.evaluate(()=>{const C=window.TruStory;return {count:C.state().cases.length,statements:C.getCurrentCase().statements.length,reference:C.getCurrentCase().sources.length,files:C.state().localEvidence.length,key:C.storageKey};});
  assert.equal(fresh.count,1);assert.equal(fresh.statements,0);assert.equal(fresh.reference,0);assert.equal(fresh.files,2);assert.match(fresh.key,/^trustory-ami-live-/);
  await page.goto(base+'/index.html?workspace=ami-tests',{waitUntil:'networkidle'});assert.equal(await page.evaluate(()=>window.TruStory.state().cases.length),10);
  await page.goto(base+'/index.html?workspace=ami-live&sample=ami-ES2002a&run=invalid',{waitUntil:'networkidle'});
  assert.equal(await page.evaluate(()=>window.TruStory.getCurrentCase().id),'invalid-ami-link');assert.equal(await page.evaluate(()=>window.TruStory.state().localEvidence.length),0);
  assert.equal(paid,0);assert.deepEqual(errors,[]);
  await page.goto(base+'/index.html?workspace=ami-tests',{waitUntil:'networkidle'});await page.evaluate(()=>window.TruStory.navigate('cases'));await page.screenshot({path:'/tmp/trustory-ten-ami.png',fullPage:true});
  console.log('10 distinct meetings;21 recordings; isolated empty fresh run; invalid link fails closed;zero AWS submissions.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
