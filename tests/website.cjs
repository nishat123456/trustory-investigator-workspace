'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || '/Users/mmnishat/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');

(async () => {
  const browser = await chromium.launch({headless: true, executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  const report = {checkedAt: new Date().toISOString(), checks: [], viewports: []};
  const check = (name, passed, detail) => { report.checks.push({name, passed: !!passed, detail}); };
  const out = path.join(__dirname, '../qa');
  await fs.mkdir(out, {recursive: true});
  try {
    const context = await browser.newContext({viewport: {width: 1440, height: 1000}, reducedMotion: 'reduce'});
    const page = await context.newPage();
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.goto(process.env.TRUSTORY_URL || 'http://127.0.0.1:4174', {waitUntil: 'networkidle'});
    assert.equal(await page.locator('.hero').count(), 0, 'The first screen must be the real workspace, not a decorative marketing hero.');
    check('operational shell opens on command center', await page.locator('#moduleView').isVisible() && (await page.locator('#moduleView').textContent()).includes('COMMAND CENTER'));
    check('legacy case panels stay hidden inside module shell', await page.locator('.tab-panel').evaluateAll(panels => panels.every(panel => panel.hidden)));
    assert.equal(await page.locator('.section-index, .eyebrow, .brand-descriptor').count(),0,'No decorative numbered sections or eyebrow labels.');
    for (const [width, height] of [[1440, 1000], [1920, 1080], [1024, 768], [768, 1024], [390, 844], [375, 667], [320, 568]]) {
      await page.setViewportSize({width, height});
      await page.evaluate(() => scrollTo(0, 0));
      const layout = await page.evaluate(() => {
        const heading = document.querySelector('.wordmark');
        const module = document.querySelector('#moduleView').getBoundingClientRect();
        return {
          overflow: document.documentElement.scrollWidth > innerWidth,
          moduleTop: module.top,
          moduleVisible: !document.querySelector('#moduleView').hidden,
          headingSize: parseFloat(getComputedStyle(heading).fontSize),
          headingFits: heading.scrollWidth <= heading.clientWidth,
          decorativeHero: !!document.querySelector('.hero, #signalCanvas')
        };
      });
      report.viewports.push({width, height, ...layout});
      check(`${width}: no page overflow`, !layout.overflow);
      check(`${width}: command center is in the first viewport`, layout.moduleVisible && layout.moduleTop < height - 40, layout.moduleTop);
      check(`${width}: brand heading fits`, layout.headingFits);
      check(`${width}: opens on the operational command center`, await page.locator('#moduleView').isVisible());
      check(`${width}: no decorative marketing hero`, !layout.decorativeHero);
      await page.screenshot({path: path.join(out, `website-${width}.png`)});
      await page.locator('#workspace').scrollIntoViewIfNeeded();
      await page.screenshot({path: path.join(out, `workspace-${width}.png`)});
      check(`${width}: workspace does not overflow`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    await page.setViewportSize({width: 1440, height: 1000});
    await page.locator('#commandButton').click();
    await page.locator('#commandInput').fill('timeline');
    check('command palette filters by module name', await page.locator('#commandResults [data-command-id]').count() === 1 && await page.locator('#commandResults').textContent().then(text => text.includes('Open Timeline Analysis')));
    check('command palette removes non-matching commands', !(await page.locator('#commandResults').textContent()).includes('Open Evidence Library'));
    await page.locator('#commandDialog [data-close]').click();
    await page.locator('[data-view="evidence"]').click();
    check('evidence library exposes verify actions', await page.locator('[data-module-action="verify"]').count() > 0);
    await page.locator('[data-module-action="verify"]').first().click();
    await page.waitForFunction(() => { const toast = document.querySelector('#toast'); return toast && !toast.hidden; });
    check('evidence verify action provides visible feedback', (await page.locator('#toast').textContent()).includes('Synthetic source identifiers'));
    await page.locator('[data-view="comparison"]').click();
    check('comparison lab uses shared review labels', (await page.locator('.finding-status').first().textContent()).trim() === 'Not reviewed');
    await page.locator('[data-view="reviews"]').click();
    check('review center uses shared review labels', (await page.locator('.finding-status').first().textContent()).trim() === 'Not reviewed');
    await page.locator('[data-view="comparison"]').click();
    check('comparison lab is reachable from product navigation', await page.locator('#moduleView').textContent().then(text => text.includes('COMPARISON LAB')));
    await page.locator('[data-view="timeline"]').click();
    check('timeline analysis is reachable from product navigation', await page.locator('#moduleView').textContent().then(text => text.includes('TIMELINE ANALYSIS')));
    await page.locator('[data-view="relationships"]').click();
    check('relationship explorer is reachable from product navigation', await page.locator('#moduleView').textContent().then(text => text.includes('RELATIONSHIP EXPLORER')));
    await page.locator('[data-view="command"]').click();
    await page.locator('[data-open="aboutDialog"]').first().click();
    await page.waitForFunction(() => {const image = document.querySelector('.project-preview img'); return image.complete && image.naturalWidth > 0;});
    check('project sheet contains an actual loaded product image', await page.locator('.project-preview img').isVisible());
    await page.locator('#aboutDialog [data-close]').click();
    await page.locator('.case-item[data-case="arrival"]').click();
    await page.locator('[data-tab="findings"]').click();
    check('authored time conflict renders', await page.locator('.finding').count() === 1);
    await page.locator('[data-decision]').selectOption('needs-context');
    await page.locator('[data-rationale]').fill('Verify arrival time against the original recording.');
    await page.locator('[data-reference]').first().click();
    check('source reference opens statement panel', await page.locator('#panel-statements').isVisible());
    check('referenced segment is highlighted and focused', await page.locator('.segment.source-focus').count() === 1 && await page.locator('.segment.source-focus').evaluate(el=>el===document.activeElement));
    await page.locator('#reviewNotes').fill('Context note retained by the browser.');
    await page.locator('#returnComparison').click();
    check('return from source retains review decision', await page.locator('#panel-findings').isVisible() && await page.locator('[data-decision]').inputValue() === 'needs-context');
    await page.locator('#reportButton').click();
    check('readable report includes source quotes, decision and notes', (await page.locator('#reportContent').textContent()).includes('Context note retained') && (await page.locator('#reportContent').textContent()).includes('Needs context') && await page.locator('#reportContent blockquote').count() === 2);
    await page.locator('#reportDialog [data-close]').click();
    await page.locator('#findingFilter').selectOption('unreviewed');
    check('review filter has a useful empty state', await page.locator('#filteredEmpty').isVisible());
    await page.locator('#findingFilter').selectOption('all');
    await page.locator('#caseSearch').fill('nomatch987');
    check('empty search state', await page.locator('.no-cases').isVisible());
    await page.locator('#caseSearch').fill('');
    await page.reload({waitUntil: 'networkidle'});
    await page.locator('#workspace').scrollIntoViewIfNeeded();
    await page.locator('.case-item[data-case="arrival"]').click();
    await page.locator('[data-tab="statements"]').click();
    check('notes persist across reload', (await page.locator('#reviewNotes').inputValue()).includes('Context note'));
    await page.locator('[data-tab="findings"]').click();
    check('decisions persist across reload', await page.locator('[data-decision]').inputValue() === 'needs-context');
    check('finding rationale persists across reload', (await page.locator('[data-rationale]').inputValue()).includes('Verify arrival time'));
    await page.locator('[data-case="apollo"]').click();
    check('public control has no candidate', await page.locator('.empty-state').isVisible());
    await page.locator('[data-tab="sources"]').click();
    check('NASA original source is linked', (await page.locator('#sourceLedger a').getAttribute('href')).startsWith('https://www.nasa.gov/'));
    const downloadWait = page.waitForEvent('download');
    await page.locator('#exportButton').click();
    const download = await downloadWait;
    const bundle = JSON.parse(await fs.readFile(await download.path(), 'utf8'));
    check('export contains selected case and review', bundle.case.id === 'apollo' && Array.isArray(bundle.review.audit));
    const imported=JSON.parse(JSON.stringify(bundle));imported.case.id='import-check';imported.case.title='Imported review check';
    await page.locator('#importInput').setInputFiles({name:'valid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(imported))});
    await page.waitForFunction(()=>document.querySelector('#caseTitle').textContent==='Imported review check');
    check('valid case bundle imports without upload', await page.locator('[data-case="import-check"]').count() === 1);
    await page.locator('#importInput').setInputFiles({name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{"id":"bad"}')});
    await page.waitForFunction(() => document.querySelector('#toast').textContent.startsWith('Import failed'));
    check('invalid JSON case shows an error', (await page.locator('#toast').textContent()).startsWith('Import failed'));
    await page.locator('[data-tab="statements"]').click();
    await page.locator('[data-tab="statements"]').press('ArrowRight');
    check('tabs support arrow-key navigation', await page.locator('[data-tab="findings"]').getAttribute('aria-selected') === 'true');
    await page.locator('#presentationButton').click();
    check('presentation mode enters', await page.locator('body').evaluate(el => el.classList.contains('presentation')));
    await page.locator('#presentationButton').click();
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload({waitUntil: 'networkidle'});
    await context.setOffline(true);
    await page.reload({waitUntil: 'domcontentloaded'});
    await page.locator('.case-item[data-case="gate"]').click();
    await page.locator('[data-tab="findings"]').click();
    check('offline reload retains local review workflow', await page.locator('.finding').count() === 1);
    await context.setOffline(false);
    check('no runtime errors', errors.length === 0, errors);
    await context.close();
    const mobile = await browser.newContext({viewport: {width: 390, height: 844}, reducedMotion: 'reduce'});
    const mobilePage = await mobile.newPage();
    await mobilePage.goto(process.env.TRUSTORY_URL || 'http://127.0.0.1:4174', {waitUntil: 'networkidle'});
    check('mobile workspace selector remains available', await mobilePage.locator('#mobileModulePicker').isVisible());
    await mobilePage.locator('#mobileModulePicker').selectOption('comparison');
    check('mobile workspace selector opens comparison lab', await mobilePage.locator('#moduleView').textContent().then(text => text.includes('COMPARISON LAB')));
    check('mobile selector does not introduce horizontal overflow', await mobilePage.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await mobile.close();
    const motion = await browser.newContext({viewport: {width: 1440, height: 1000}, reducedMotion: 'no-preference'});
    const moving = await motion.newPage();
    await moving.goto(process.env.TRUSTORY_URL || 'http://127.0.0.1:4174', {waitUntil: 'networkidle'});
    await moving.locator('.case-item[data-case="arrival"]').click();
    await moving.locator('[data-tab="statements"]').click();
    const transition = await moving.locator('#panel-statements').evaluate(el => getComputedStyle(el).animationName);
    check('view changes have intentional motion', transition === 'view-enter');
    await moving.locator('[data-open="settingsDialog"]').click();
    await moving.locator('#motionToggle').uncheck();
    await moving.locator('#settingsDialog [data-close]').click();
    check('motion control disables transitions', await moving.locator('#panel-statements').evaluate(el => getComputedStyle(el).animationName) === 'none');
    await motion.close();
    const awsContext = await browser.newContext({serviceWorkers: 'block', reducedMotion: 'reduce'});
    const awsPage = await awsContext.newPage();
    let awsCalls = 0, awsMode = 'connected';
    await awsPage.route('**/api/aws/status', async route => {
      awsCalls++;
      if (awsMode === 'offline') return route.abort('internetdisconnected');
      if (awsMode === 'failed') return route.fulfill({status: 503, body: 'Unavailable'});
      return route.fulfill({contentType: 'application/json', body: JSON.stringify({
        connected: awsMode === 'connected', role: 'msaih_IsbUsersPS', region: 'us-east-1', cloudProcessing: false,
        message: 'AWS SSO is unavailable. Sign in again.'
      })});
    });
    await awsPage.goto(process.env.TRUSTORY_URL || 'http://127.0.0.1:4174', {waitUntil: 'networkidle'});
    check('AWS never polls on page load', awsCalls === 0);
    await awsPage.locator('[data-open="settingsDialog"]').click();
    check('opening settings does not query AWS', awsCalls === 0);
    for (const [mode, expected] of [['connected', 'Connected'], ['expired', 'AWS SSO is unavailable'], ['failed', 'AWS check unavailable'], ['offline', 'AWS check unavailable']]) {
      awsMode = mode;
      await awsPage.locator('#awsCheckButton').click();
      await awsPage.waitForFunction(() => !document.querySelector('#awsCheckButton').disabled);
      check(`AWS ${mode} state handled`, (await awsPage.locator('#awsState').textContent()).startsWith(expected));
    }
    check('cloud processing remains visibly off', (await awsPage.locator('.connection-badge').textContent()) === 'CLOUD PROCESSING OFF');
    await awsContext.close();
    await fs.writeFile(path.join(out, 'website-results.json'), JSON.stringify(report, null, 2));
    const failed = report.checks.filter(c => !c.passed);
    console.log(JSON.stringify({passed: report.checks.length - failed.length, failed, viewports: report.viewports}, null, 2));
    assert.equal(failed.length, 0, `${failed.length} website checks failed`);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
