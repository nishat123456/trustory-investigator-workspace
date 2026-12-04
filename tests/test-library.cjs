'use strict';
const assert = require('node:assert/strict');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.TRUSTORY_URL || 'http://127.0.0.1:4174';
(async () => {
  const browser = await chromium.launch({headless:true, executablePath:process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  try {
    const context = await browser.newContext({viewport:{width:1440,height:1000}});
    const page = await context.newPage();
    const errors = [];
    let paid = 0;
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', r => {if (r.method() === 'POST' && r.url().includes('/api/aws/')) paid++;});
    await page.goto(base + '/index.html?workspace=tests', {waitUntil:'networkidle'});
    const cases = await page.evaluate(() => window.TruStory.state().cases.map(c => ({id:c.id,title:c.title,statements:c.statements.length})));
    assert.equal(cases.length, 10);
    assert.equal(new Set(cases.map(c => c.id)).size, 10);
    assert.ok(cases.every(c => c.statements >= 3));
    await page.evaluate(() => window.TruStory.navigate('cases'));
    assert.equal(await page.locator('#caseTable tbody tr').count(), 10);
    console.log('All ten distinct test cases appear in All Cases.');
    for (const item of cases) {
      await page.evaluate(id => {window.TruStory.selectCase(id);window.TruStory.navigate('interviews');}, item.id);
      await page.waitForFunction(id => {const C=window.TruStory,c=C.state().cases.find(c=>c.id===id);return c.meta.testAssets.filter(a=>a.audio).every(a=>C.media(id,a.statementId));}, item.id);
      await page.waitForSelector('#iwPlayer');
      await page.waitForFunction(() => document.getElementById('iwPlayer').readyState >= 1);
      await page.locator('#iwPlayer').evaluate(async p => {p.currentTime=.1;await p.play();});
      await page.waitForFunction(() => document.getElementById('iwPlayer').currentTime > .15);
      await page.locator('#iwPlayer').evaluate(p => p.pause());
      const verified = await page.evaluate(async id => {
        const C=window.TruStory,c=C.state().cases.find(c=>c.id===id);
        for(const a of c.meta.testAssets){
          const r=await fetch(`/assets/test-cases/${id}/${a.file}`);if(!r.ok)return false;
          const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',await r.arrayBuffer()))].map(b=>b.toString(16).padStart(2,'0')).join('');if(hash!==a.sha256)return false;
        }
        C.validateCase(c);return c.statements.every(s=>s.segments.every(g=>g.claims.length===0));
      }, item.id);
      assert.ok(verified, item.id + ': actual files/hash/source citations/absence of injected reference claims');
      console.log('Verified playback and all source hashes: ' + item.id);
    }
    assert.equal(await page.evaluate(() => window.TruStory.compareCase(window.TruStory.state().cases.find(c=>c.id==='c04-control')).length), 0);
    const review = await page.evaluate(() => {
      const C=window.TruStory,c=C.getCurrentCase(),f=C.compareCase(c)[0];C.decide(c.id,f.id,'needs-context');return {caseId:c.id,findingId:f.id};
    });
    await page.reload({waitUntil:'networkidle'});
    assert.equal(await page.evaluate(r=>window.TruStory.state().reviews[r.caseId].decisions[r.findingId],review),'needs-context');
    const normal = await context.newPage();
    await normal.goto(base+'/',{waitUntil:'networkidle'});
    assert.equal(await normal.evaluate(()=>window.TruStory.state().cases.some(c=>c.meta.testCase)),false);
    assert.equal(await normal.evaluate(()=>window.TruStory.storageKey),'trustory-review-v3');
    assert.equal(paid,0);
    assert.deepEqual(errors,[]);
    await page.evaluate(()=>window.TruStory.navigate('cases'));
    await page.screenshot({path:'/tmp/trustory-ten-cases.png',fullPage:true});
    console.log('Control, review persistence, normal-workspace isolation and zero cloud submissions verified.');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
