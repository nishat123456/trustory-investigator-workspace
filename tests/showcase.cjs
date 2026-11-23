'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || '/Users/mmnishat/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');

(async () => {
  const browser = await chromium.launch({headless: true, executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  const report = {checkedAt: new Date().toISOString(), checks: []};
  const check = (name, passed, detail) => report.checks.push({name, passed: !!passed, detail});
  const out = path.join(__dirname, '../qa');
  await fs.mkdir(out, {recursive: true});
  try {
    const context = await browser.newContext({viewport: {width: 1440, height: 900}, reducedMotion: 'reduce'});
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const base = process.env.TRUSTORY_URL || 'http://127.0.0.1:4174';
    const response = await page.goto(`${base}/showcase.html`, {waitUntil: 'networkidle'});
    assert.equal(response.status(), 200, 'Showcase route must be available.');
    check('showcase has a direct product handoff', await page.locator('a[href="./index.html#workspace"]').count() >= 2);
    check('showcase states synthetic data boundary', (await page.locator('body').textContent()).includes('SYNTHETIC CASE'));
    check('showcase states advisory boundary', (await page.locator('body').textContent()).includes('No lie score'));
    check('showcase explains manual labor impact', (await page.locator('#impact').textContent()).includes('MANUAL LABOR') && (await page.locator('#impact').textContent()).includes('shorter path to the source'));
    check('showcase links public grounding sources', await page.locator('#impact .source-links a').count() === 2 && await page.locator('#architecture .source-links a').count() === 3);
    check('showcase uses only white and black surfaces', await page.evaluate(() => {
      const selectors = ['body', '.showcase-header', '.hero-section', '.section-light', '.section-paper', '.section-warm', '.section-dark', '.evidence-card', '.fragment', '.fragment-center', '.impact-grid article', '.comparison-board', '.claim-panel', '.model-card', '.estimate-band', '.architecture-callout', '.showcase-footer'];
      return selectors.flatMap(selector => [...document.querySelectorAll(selector)]).every(element => {
        const background = getComputedStyle(element).backgroundColor;
        return background === 'rgb(255, 255, 255)' || background === 'rgb(17, 24, 29)' || background.startsWith('rgba(17, 24, 29') || background.startsWith('rgba(255, 255, 255');
      });
    }));
    check('editable value model renders', await page.locator('#caseValueNote').textContent() === '$68 per case');
    check('monthly scenario value renders', await page.locator('#monthlyValueOutput').textContent() === '$1,353');
    check('net scenario value renders', await page.locator('#netValueOutput').textContent() === '$1,353');
    check('zero platform cost is disclosed', await page.locator('#valueNote').textContent() === 'no platform cost entered');
    check('capacity returned renders', await page.locator('#hoursOutput').textContent() === '30.0 hrs');
    check('planning band renders', await page.locator('#lowEstimate').textContent() === '15.0 hrs · $676/mo' && await page.locator('#baseEstimate').textContent() === '30.0 hrs · $1,353/mo' && await page.locator('#highEstimate').textContent() === '45.0 hrs · $2,029/mo');
    check('BLS source link exists', await page.locator('a[href="https://www.bls.gov/news.release/ocwage.htm"]').count() === 1);
    await page.locator('#reductionInput').fill('50');
    check('value model responds to assumptions', await page.locator('#caseValueNote').textContent() === '$169 per case');
    check('monthly value model responds to assumptions', await page.locator('#monthlyValueOutput').textContent() === '$3,382' && await page.locator('#netValueOutput').textContent() === '$3,382');
    await page.locator('#platformCostInput').fill('500');
    check('platform cost reduces net scenario value', await page.locator('#netValueOutput').textContent() === '$2,882' && (await page.locator('#valueNote').textContent()).includes('entered $500 platform cost'));
    check('platform cost reduces planning band values', await page.locator('#lowEstimate').textContent() === '15.0 hrs · $176/mo' && await page.locator('#baseEstimate').textContent() === '30.0 hrs · $853/mo' && await page.locator('#highEstimate').textContent() === '45.0 hrs · $1,529/mo');
    await page.locator('#reductionInput').fill('30');
    for (const [width, height] of [[1440, 900], [1024, 768], [768, 1024], [390, 844], [375, 667]]) {
      await page.setViewportSize({width, height});
      await page.evaluate(() => scrollTo(0, 0));
      await page.waitForTimeout(40);
      const layout = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth > innerWidth,
        heroVisible: document.querySelector('.hero-section').getBoundingClientRect().top <= 1,
        primaryActionVisible: document.querySelector('.primary-action').getBoundingClientRect().right <= innerWidth + 1,
        progressWidth: getComputedStyle(document.querySelector('#progressBar')).width
      }));
      check(`${width}x${height}: no horizontal overflow`, !layout.overflow, layout);
      check(`${width}x${height}: hero begins at top`, layout.heroVisible, layout);
      check(`${width}x${height}: primary action fits`, layout.primaryActionVisible, layout);
      await page.screenshot({path: path.join(out, `showcase-${width}.png`), fullPage: false});
    }
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(80);
    check('scroll progress reaches the end', await page.locator('#progressBar').evaluate(el => parseFloat(getComputedStyle(el).width) > 0));
    await page.locator('#workflow').scrollIntoViewIfNeeded();
    await page.waitForTimeout(100);
    check('workflow steps are present', await page.locator('.workflow-step').count() === 4);
    check('workflow step is active', await page.locator('.workflow-step.active').count() === 1);
    check('proposed AWS services are labeled', await page.locator('.service-state').allTextContents().then(values => values.every(value => ['PROPOSED', 'GUARDRAIL'].includes(value))));
    check('no runtime errors', errors.length === 0, errors);
    await fs.writeFile(path.join(out, 'showcase-results.json'), JSON.stringify(report, null, 2));
    const failed = report.checks.filter(item => !item.passed);
    console.log(JSON.stringify({passed: report.checks.length - failed.length, failed}, null, 2));
    assert.equal(failed.length, 0, `${failed.length} showcase checks failed`);
    await context.close();
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
