'use strict';
// Functional regression for the redesigned module workspaces. Requires a running server and Playwright:
//   PLAYWRIGHT_MODULE=... CHROME_PATH=... TRUSTORY_URL=http://127.0.0.1:4174 node tests/product.cjs
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.TRUSTORY_URL || 'http://127.0.0.1:4174';
const results = [];
const check = (name, ok, detail = '') => { results.push({name, ok: !!ok}); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` · ${detail}` : ''}`); };
const view = (page, v) => page.evaluate(v => document.querySelector(`.product-nav [data-view="${v}"]`).click(), v);

(async () => {
  const browser = await chromium.launch({headless: true, executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  try {
    const context = await browser.newContext({viewport: {width: 1440, height: 900}});
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(base + '/', {waitUntil: 'networkidle'});

    const titles = [];
    for (const v of ['command', 'cases', 'evidence', 'interviews', 'comparison', 'timeline', 'relationships', 'coverage', 'reviews', 'reports', 'audit', 'admin']) { await view(page, v); titles.push(await page.locator('#moduleView h2').first().textContent()); }
    check('all twelve modules render a workspace title', titles.length === 12 && titles.every(Boolean), titles.join(', '));

    // Comparison Lab decision is shared with the case workspace and the audit log.
    await view(page, 'comparison');
    await page.locator('.p-decision', {hasText: 'Needs context'}).click();
    const decided = await page.evaluate(() => { const s = window.TruStory.state(); const item = s.cases.find(c => c.id === 'riverside-incident'); const f = window.TruStory.compareCase(item)[0]; return {d: s.reviews[item.id].decisions[f.id], audit: s.reviews[item.id].audit.at(-1).action}; });
    check('Comparison Lab decision is recorded through the shared state', decided.d === 'needs-context' && /^Decision:/.test(decided.audit), decided.audit);
    await page.locator('#labRationale').fill('Arrival times differ by thirty minutes; check the gate log.');
    await page.locator('#labRationale').blur();
    await page.evaluate(() => document.querySelector('.product-nav [data-view="comparison"]').click());
    await page.evaluate(() => { const m = document.getElementById('mobileModulePicker'); m.value = 'casework'; m.dispatchEvent(new Event('change')); });
    await page.waitForTimeout(200);
    const casework = await page.locator('#findingList [data-decision]').first().inputValue();
    check('case workspace shows the same decision', casework === 'needs-context');
    await page.reload({waitUntil: 'networkidle'});
    await view(page, 'comparison');
    check('rationale persists across reload', /thirty minutes/.test(await page.locator('#labRationale').inputValue()));
    await view(page, 'reviews');
    check('Review Center reflects the decision', (await page.locator('#reviewQueue').textContent()).includes('Needs context'));

    // Keyboard: j moves to the next finding.
    await view(page, 'comparison');
    await page.locator('.p-lab-main').click({position: {x: 5, y: 5}});
    await page.keyboard.press('j');
    check('j moves to the next finding', /F-002/.test(await page.locator('.p-lab-head').textContent()));

    // Evidence registration survives a later review save (previous data-loss bug).
    await view(page, 'evidence');
    const tmp = path.join(os.tmpdir(), 'trustory-evidence-test.txt'); fs.writeFileSync(tmp, 'Synthetic supporting note for a regression test.');
    await page.setInputFiles('#evidenceInput', tmp);
    await page.waitForTimeout(400);
    await view(page, 'comparison');
    await page.locator('.p-decision', {hasText: 'Dismissed'}).click();
    await page.reload({waitUntil: 'networkidle'});
    await view(page, 'evidence');
    check('registered evidence survives a later save and reload', (await page.locator('#evidenceTable').textContent()).includes('trustory-evidence-test.txt'));

    // Report reflects review state; JSON export downloads.
    await view(page, 'reports');
    const doc = await page.locator('#reportDoc').textContent();
    check('report contains decision, rationale and limitations', /Needs context|Dismissed/.test(doc) && /thirty minutes/.test(doc) && /chain of custody/.test(doc));
    const download = page.waitForEvent('download', {timeout: 5000}).catch(() => null);
    await page.locator('[data-module-action="export-json"]').click();
    check('JSON export downloads from Reports', !!(await download));

    // Audit ledger: honest recorder, filters.
    await view(page, 'audit');
    check('audit rows carry no fabricated actor', !(await page.locator('#auditTable').textContent()).includes('Investigator 01'));
    check('audit names the browser session, not a person', (await page.locator('.p-inspector').textContent()).includes('no user identity is captured'));

    // Navigation collapse persists.
    await page.locator('#navCollapse').click();
    await page.reload({waitUntil: 'networkidle'});
    check('navigation collapse persists', await page.evaluate(() => document.body.classList.contains('nav-collapsed')));
    await page.locator('#navCollapse').click();

    check('no console errors or CSP violations', errors.length === 0, errors.slice(0, 2).join(' | '));

    // Demo workspace: modules read the isolated workspace, media is hash-verified, word confidence flags render.
    const demo = await browser.newPage({viewport: {width: 1440, height: 900}});
    await demo.goto(base + '/index.html?workspace=demo', {waitUntil: 'networkidle'});
    await demo.waitForFunction(() => window.TruStory.state().cases.some(c => c.id === 'north-entrance-ten'), null, {timeout: 15000});
    await demo.waitForTimeout(1500);
    await demo.evaluate(() => document.querySelector('.product-nav [data-view="interviews"]').click());
    await demo.locator('.p-source', {hasText: 'North post radio log'}).click();
    check('demo workspace: recording attached after hash check', await demo.locator('#iwPlayer').count() === 1);
    check('demo workspace: low-confidence words flagged', await demo.locator('#iwTranscript .word.low-confidence').count() >= 3);
    await demo.close();
  } finally {
    await browser.close();
    const failed = results.filter(r => !r.ok);
    console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
    process.exitCode = failed.length ? 1 : 0;
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
