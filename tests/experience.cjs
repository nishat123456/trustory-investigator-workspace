'use strict';
// Browser rehearsal for /experience. Requires a running server (npm start) plus Playwright and Chrome:
//   PLAYWRIGHT_MODULE=/path/to/playwright-core CHROME_PATH=/path/to/chrome TRUSTORY_URL=http://127.0.0.1:4174 node tests/experience.cjs
// Set TRUSTORY_LIVE=1 to also run the live extraction check (calls Amazon Textract once; a fraction of a cent).
const assert = require('node:assert/strict');
const fs=require('node:fs/promises');const path=require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.TRUSTORY_URL || 'http://127.0.0.1:4174';
const results = [];
const check = (name, passed, detail = '') => { results.push({name, passed: !!passed, detail}); console.log(`${passed ? 'ok  ' : 'FAIL'} ${name}${detail ? ` · ${detail}` : ''}`); };
const wait = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch({headless: true, executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  try {
    const context = await browser.newContext({viewport: {width: 1920, height: 1080}});
    const page = await context.newPage();
    const errors = [], apiCalls = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('request', r => { if (r.url().includes('/api/aws/')) apiCalls.push(`${r.method()} ${new URL(r.url()).pathname}`); });
    await page.goto(base + '/experience', {waitUntil: 'networkidle'});
    await page.waitForSelector('#preload.done', {timeout: 20000});
    const x = () => page.evaluate(() => window.__experience);
    await x();

    const scenes = await page.$$eval('.scene', s => s.map(n => ({id: n.dataset.scene, target: Number(n.dataset.target), failed: n.dataset.failed === 'true'})));
    check('twelve scenes render without build failures', scenes.length === 12 && scenes.every(s => !s.failed));
    check('scene timing targets total 15:00', scenes.reduce((n, s) => n + s.target, 0) === 900, `${scenes.reduce((n, s) => n + s.target, 0)} s`);
    check('presenter controls hidden by default', await page.locator('#hud').isHidden());

    // Stage navigation forward and back
    const y0 = await page.evaluate(() => scrollY);
    for (let i = 0; i < 3; i++) { await page.keyboard.press('ArrowDown'); await wait(1400); }
    const y1 = await page.evaluate(() => scrollY);
    check('ArrowDown advances narrative stages', y1 > y0, `${y0} → ${Math.round(y1)}`);
    await page.keyboard.press('ArrowUp'); await wait(1400);
    check('ArrowUp reverses one stage', (await page.evaluate(() => scrollY)) < y1);

    // Chapter navigation
    await page.keyboard.press('8'); await wait(1800);
    const current = await page.evaluate(() => window.__experience.state.current);
    check('number keys jump to chapters', current === '08', `current ${current}`);
    const arcs = await page.$$eval('#s08-arcs path', p => p.length);
    const findings = await page.evaluate(() => fetch('/assets/demo/replay.json').then(r => r.json()).then(b => b.case.meta.awsComparison.findings.length));
    check('every captured Bedrock finding is drawn as one arc', arcs === findings, `${arcs} arcs, ${findings} findings`);

    // Source references: each candidate's quoted value must appear in its statement text
    const refsOk = await page.evaluate(async () => {
      const b = await (await fetch('/assets/demo/replay.json')).json();
      return b.case.meta.awsComparison.findings.every(f => f.refs.every(r => b.case.statements.find(s => s.id === r.statementId).segments[r.segmentIndex].text.includes(r.quote)));
    });
    check('all displayed quotations exist in their cited source segments', refsOk);

    // Confidence values are the captured Transcribe values
    const conf = await page.evaluate(async () => {
      const b = await (await fetch('/assets/demo/replay.json')).json();
      const words = b.case.statements.find(s => s.id === 'E03').segments[0].words;
      const shown = [...document.querySelectorAll('#s07-text .w')].map(w => Number(w.dataset.c));
      return {same: shown.length === words.length && shown.every((c, i) => c === words[i].probability), n: shown.length};
    });
    check('confidence scene shows the captured per-word values', conf.same, `${conf.n} words`);

    // Demonstration mode: enter, interact, exit; position preserved; data isolated
    const before = await page.evaluate(() => localStorage.getItem('trustory-review-v3'));
    await page.keyboard.press('d'); await wait(3500);
    const inDemo = await page.evaluate(() => document.body.classList.contains('demo'));
    const savedY = await page.evaluate(() => window.__experience.state.savedY);
    check('D enters interactive demonstration', inDemo);
    await page.mouse.move(960, 500); await page.mouse.wheel(0, 2400); await wait(600);
    check('page does not advance while the product is interactive', Math.abs((await page.evaluate(() => scrollY)) - savedY) < 2);
    const frame = page.frameLocator('#appFrame');
    await frame.locator('.p-decision').filter({hasText:'Needs context'}).click();
    await frame.locator('#labRationale').fill('Gate state differs between accounts A and B. Verify against an independent source.');
    await frame.locator('#labRationale').blur();
    await frame.locator('.product-nav [data-view="reports"]').click();
    const report = await frame.locator('#reportDoc').innerText();
    check('report generated inside the embedded product', /Needs context/.test(report) && /independent source/.test(report));
    await fs.mkdir(path.join(__dirname,'../qa/workflow'),{recursive:true});await page.screenshot({path:path.join(__dirname,'../qa/workflow/journey-f-embedded.png')});

    const demoStore = await page.evaluate(() => localStorage.getItem('trustory-demo-workspace-v1'));
    check('demo review saved only in the isolated demo workspace', /needs-context/.test(demoStore || '') && (await page.evaluate(() => localStorage.getItem('trustory-review-v3'))) === before);
    const download = page.waitForEvent('download', {timeout: 5000}).catch(() => null);
    await frame.locator('[data-module-action="export-json"]').click();
    const file = await download;
    check('JSON export downloads from the embedded product', file && /trustory-north-entrance-ten-review\.json/.test(file.suggestedFilename()), file?.suggestedFilename());
    await page.locator('#exitDemo').click(); await wait(1200);
    check('exit restores the exact presentation position', !(await page.evaluate(() => document.body.classList.contains('demo'))) && Math.abs((await page.evaluate(() => scrollY)) - savedY) < 2);

    // Reverse scroll through the whole film must not trigger any backend operation
    const callsBefore = apiCalls.length;
    await page.keyboard.press('='); await wait(1800);
    await page.evaluate(async () => { const e = window.__experience; for (let y = document.documentElement.scrollHeight; y > 0; y -= 900) { e.state.lenis.scrollTo(y, {immediate: true, force: true}); await new Promise(r => requestAnimationFrame(r)); } });
    await wait(500);
    check('reverse scrolling performs no AWS or processing requests', apiCalls.length === callsBefore, apiCalls.slice(callsBefore).join(', '));

    // Cost model arithmetic against the cited unit prices
    const cost = await page.evaluate(async () => {
      const {costModel, defaults} = await import('/experience/cost.js');
      const bench = await (await fetch('/experience/benchmarks.json')).json();
      const m = costModel(defaults, bench);
      const sync = costModel({...defaults, rate: 'transcribeSync'}, bench);
      return {audio: m.audioMin, human: m.perCase.human, transcription: m.parts.transcription, staff: m.perCase.staff, review: m.parts.review, sync: sync.parts.transcription, syncMonth: sync.parts.transcription * defaults.cases};
    });
    check('cost model: Transcribe sync 75 × $0.007 = $0.525 ($10.50 for 20 cases)', Math.abs(cost.sync - .525) < 1e-9 && Math.abs(cost.syncMonth - 10.5) < 1e-9);
    check('cost model: 75 audio minutes per case', cost.audio === 75);
    check('cost model: Rev 75 × $1.99 = $149.25', Math.abs(cost.human - 149.25) < 1e-9);
    check('cost model: Transcribe 75 × $0.006 = $0.45', Math.abs(cost.transcription - .45) < 1e-9);
    check('cost model: staff 1.25 h × 5 × $37.86 = $236.625', Math.abs(cost.staff - 236.625) < 1e-9);
    check('cost model: review 75 × 1.5 / 60 × $34.15 (Mississippi mean) = $64.03', Math.abs(cost.review - 64.03125) < 1e-9);

    // Citations reachable from the narrative
    await page.keyboard.press('c'); await wait(300);
    const cites = await page.locator('#citeBody section').count();
    check('citations open from the presentation', cites >= 10, `${cites} sources`);
    await page.keyboard.press('Escape');

    // Reset demo workspace
    page.once('dialog', d => d.accept());
    await page.evaluate(() => document.querySelector('[data-action="reset"]').click());
    await wait(2500);
    check('reset clears the isolated demo workspace', !/needs-context/.test((await page.evaluate(() => localStorage.getItem('trustory-demo-workspace-v1'))) || ''));

    check('no console or page errors', errors.length === 0, errors.slice(0, 3).join(' | '));

    // Reduced motion: every scene rendered in its complete state, no pinning
    const reduced = await browser.newPage({viewport: {width: 1440, height: 900}, reducedMotion: 'reduce'});
    await reduced.goto(base + '/experience', {waitUntil: 'networkidle'});
    await reduced.waitForSelector('#preload.done', {timeout: 20000});
    check('reduced-motion mode has no pinned sequences', (await reduced.$$('.pin-spacer')).length === 0);
    await reduced.close();

    // Offline: once cached by the service worker, the presentation loads with no network
    const offline = await browser.newContext({viewport: {width: 1440, height: 900}});
    const p2 = await offline.newPage();
    await p2.goto(base + '/experience', {waitUntil: 'networkidle'});
    await p2.evaluate(() => navigator.serviceWorker.ready);
    await p2.reload({waitUntil: 'networkidle'});
    await offline.setOffline(true);
    await p2.reload({waitUntil: 'load'});
    await p2.waitForSelector('#preload.done', {timeout: 20000}).catch(() => {});
    check('presentation loads offline from the service worker cache', await p2.locator('#preload.done').count() === 1 && /OFFLINE|REPLAY/.test(await p2.locator('#modeTag').innerText()));
    await offline.close();

    if (process.env.TRUSTORY_LIVE === '1') {
      const p3 = await browser.newPage({viewport: {width: 1920, height: 1080}});
      await p3.goto(base + '/experience?mode=live', {waitUntil: 'networkidle'});
      await p3.waitForSelector('#preload.done');
      await p3.waitForFunction(() => /LIVE · AWS|unavailable/.test(document.querySelector('#modeTag').textContent), null, {timeout: 20000});
      const tag = await p3.locator('#modeTag').innerText();
      if (/unavailable/.test(tag)) check('live mode reports AWS unavailability honestly', true, tag);
      else {
        await p3.evaluate(() => window.__experience.goScene('05', true)); await wait(800);
        await p3.locator('#liveExtract').click();
        await p3.waitForFunction(() => /Live just now|stopped/.test(document.querySelector('#liveState').textContent), null, {timeout: 120000});
        const state = await p3.locator('#liveState').innerText();
        check('live mode processes E06 and E09 through the real endpoints', /Live just now/.test(state) && /matches register/.test(state), state);
      }
      await p3.close();
    }
  } finally {
    await browser.close();
    const failed = results.filter(r => !r.passed);
    console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
    process.exitCode = failed.length ? 1 : 0;
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
