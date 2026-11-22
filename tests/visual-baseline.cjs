'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || '/Users/mmnishat/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({headless: true, executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  try {
    const page = await browser.newPage({viewport: {width: 1440, height: 1000}, reducedMotion: 'reduce'});
    await page.goto(process.env.TRUSTORY_URL || 'http://127.0.0.1:4174', {waitUntil: 'networkidle'});
    await fs.mkdir(path.join(__dirname, '../qa'), {recursive: true});
    await page.screenshot({path: path.join(__dirname, '../qa/before-desktop.png')});
    await page.locator('#workspace').scrollIntoViewIfNeeded();
    await page.locator('.review-shell').screenshot({path: path.join(__dirname, '../qa/product-workspace.png')});
    console.log(JSON.stringify(await page.evaluate(() => ({
      title: document.title,
      width: innerWidth,
      overflow: document.documentElement.scrollWidth > innerWidth,
      heroHeight: document.querySelector('.hero').getBoundingClientRect().height,
      errors: [...document.querySelectorAll('img')].filter(img => !img.complete || !img.naturalWidth).length
    })), null, 2));
    await page.setViewportSize({width: 390, height: 844});
    await page.evaluate(() => scrollTo(0, 0));
    await page.screenshot({path: path.join(__dirname, '../qa/before-mobile.png')});
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
