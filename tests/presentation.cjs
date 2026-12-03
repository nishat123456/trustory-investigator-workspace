'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || '/Users/mmnishat/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({headless: true, executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  const report = {checkedAt: new Date().toISOString(), checks: []};
  const check = (name, passed, detail) => report.checks.push({name, passed: !!passed, detail});
  try {
    const context = await browser.newContext({reducedMotion: 'reduce'});
    const page = await context.newPage();
    const errors = [];page.on('pageerror', error => errors.push(error.message));
    const base = process.env.TRUSTORY_URL || 'http://127.0.0.1:4174';
    const response = await page.goto(base + '/presentation.html', {waitUntil: 'networkidle'});
    assert.equal(response.status(), 200, 'The offline presentation must be available.');
    assert.equal(await page.locator('.slide').count(), 9);
    check('running order totals exactly fifteen minutes', await page.locator('.slide').evaluateAll(slides => slides.reduce((sum, slide) => sum + Number(slide.dataset.seconds), 0)) === 900);
    for (const [width, height] of [[1920,1080],[1280,720],[768,1024],[375,667],[667,375]]) {
      await page.setViewportSize({width,height});
      await page.evaluate(() => document.fonts?.ready);
      await page.waitForTimeout(50);
      for (let index = 0; index < 9; index++) {
        await page.locator('#slideSelect').selectOption(String(index));
        await page.evaluate(() => new Promise(requestAnimationFrame));
        await page.waitForTimeout(10);
        const layout = await page.locator('.slide:not([hidden])').evaluate(el => {
          const content = el.querySelector('.slide-content');
          const controls = document.querySelector('.deck-controls').getBoundingClientRect();
          const bottomSafe = controls.top > innerHeight / 2 ? controls.height + 16 : 0;
          return {horizontal: document.documentElement.scrollWidth > innerWidth,
            contentOverflow: content.scrollHeight > content.clientHeight + 1,
            outside: [...content.children].some(child => {const r=child.getBoundingClientRect();return r.bottom > innerHeight - bottomSafe || r.right > innerWidth + 1;})};
        });
        check(`${width}x${height} slide ${index + 1}: fits viewport`, !layout.horizontal && !layout.contentOverflow && !layout.outside, layout);
      }
      await page.locator('#slideSelect').selectOption('0');
      await page.screenshot({path: path.join(__dirname, `../qa/presentation-${width}.png`)});
    }
    await page.setViewportSize({width:1280,height:720});
    await page.locator('#nextSlide').click();
    check('next arrow navigates', await page.locator('#slideSelect').inputValue() === '1');
    await page.locator('body').click({position:{x:10,y:10}});
    await page.keyboard.press('ArrowRight');
    check('keyboard navigation works', await page.locator('#slideSelect').inputValue() === '2');
    await page.locator('#notesButton').click();
    check('speaker notes open with current talking points', await page.locator('#presenterNotes').isVisible() && (await page.locator('#notesText').textContent()).length > 80);
    check('speaker notes dialog intersects viewport', await page.locator('#presenterNotes').evaluate(el => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth; }));
    const firstNotes = await page.locator('#notesText').textContent();
    await page.locator('#slideSelect').selectOption('3');
    check('speaker notes follow slide navigation', await page.locator('#presenterNotes').isVisible() && (await page.locator('#notesText').textContent()) !== firstNotes);
    await page.keyboard.press('Escape');
    check('speaker notes close with Escape', await page.locator('#presenterNotes').evaluate(el => !el.open));
    await page.locator('#slideSelect').selectOption('1');
    await page.locator('#notesButton').focus();
    await page.keyboard.press('Space');
    check('space on notes control does not advance the deck', await page.locator('#slideSelect').inputValue() === '1' && await page.locator('#presenterNotes').evaluate(el => el.open));
    await page.keyboard.press('Escape');
    await page.locator('#timerButton').click();
    await page.waitForTimeout(1100);
    check('rehearsal timer advances', (await page.locator('#elapsed').textContent()) !== '00:00');
    await page.locator('#timerButton').click();
    await page.locator('#resetTimer').click();
    check('timer resets', await page.locator('#elapsed').textContent() === '00:00');
    await page.locator('#slideSelect').selectOption('3');
    check('live demo and screenshot backup are present', await page.locator('#openDemo').getAttribute('href') === './index.html#workspace' && await page.locator('.slide:not([hidden]) img').evaluate(el=>el.complete && el.naturalWidth>0));
    await page.evaluate(async () => {await navigator.serviceWorker.ready;});
    await page.reload({waitUntil:'networkidle'});
    const cacheState = await page.evaluate(async () => {
      const name=(await caches.keys()).find(k=>k.startsWith('trustory-shell-'));
      const keys = await caches.open(name).then(cache => cache.keys());
      const paths = keys.map(request => new URL(request.url).pathname);
      return {controlled: Boolean(navigator.serviceWorker.controller), files: ['./presentation.html','./presentation.css','./presentation.js','./showcase.html','./showcase.css','./showcase.js','./assets/product-comparison.webp'].every(file => paths.includes(new URL(file, location.href).pathname))};
    });
    check('presentation service worker controls a complete deck cache', cacheState.controlled && cacheState.files, cacheState);
    await context.setOffline(true);
    await page.reload({waitUntil:'domcontentloaded'});
    await page.locator('#slideSelect').selectOption('3');
    check('deck and backup image work offline', await page.locator('.slide:not([hidden]) img').evaluate(el=>el.complete && el.naturalWidth>0));
    check('no presentation runtime errors', errors.length === 0, errors);
    await fs.writeFile(path.join(__dirname,'../qa/presentation-results.json'),JSON.stringify(report,null,2));
    const failed = report.checks.filter(item=>!item.passed);
    console.log(JSON.stringify({passed:report.checks.length-failed.length,failed},null,2));
    assert.equal(failed.length,0);
    await context.close();
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
