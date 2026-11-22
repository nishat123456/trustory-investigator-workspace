'use strict';
const path = require('node:path');
const modules = process.env.WORKSPACE_NODE_MODULES || '/Users/mmnishat/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules';
const { chromium } = require(path.join(modules, 'playwright'));
const sharp = require(path.join(modules, 'sharp'));
(async () => {
  const browser = await chromium.launch({headless: true, executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  try {
    const page = await browser.newPage({viewport: {width: 1440, height: 1000}, reducedMotion: 'reduce'});
    await page.goto(process.env.TRUSTORY_URL || 'http://127.0.0.1:4174', {waitUntil: 'networkidle'});
    await page.locator('[data-tab="findings"]').click();
    const desktop = await page.locator('#panel-findings').screenshot();
    await sharp(desktop).webp({quality: 88}).toFile(path.join(__dirname, '../assets/product-comparison.webp'));
    await page.setViewportSize({width: 390, height: 844});
    const mobile = await page.locator('.finding').screenshot();
    await sharp(mobile).webp({quality: 88}).toFile(path.join(__dirname, '../assets/product-mobile.webp'));
    console.log('Saved two screenshots of the actual comparison workflow as local WebP product assets.');
  } finally { await browser.close(); }
})().catch(error => {console.error(error); process.exitCode = 1;});
