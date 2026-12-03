/** Exercise relative module/assets and navigation beneath a GitHub Pages-style prefix. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';
const baseURL = process.env.BASE_URL || 'http://127.0.0.1:8001/developer-village/';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] });
const failures = [], errors = [];
let passed = false;
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  page.on('requestfailed', request => failures.push(request.url()));
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(baseURL, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.body.classList.contains('world-ready'));
  await page.locator('#loader').waitFor({ state: 'hidden' });
  assert.equal(await page.locator('.world-label').count(), 8);
  await page.locator('.world-label[data-destination="contact"]').click();
  if (await page.locator('#skip-walk').isVisible()) await page.locator('#skip-walk').click({timeout:1500}).catch(()=>{});
  await page.locator('#portfolio-panel').waitFor({ state: 'visible' });
  assert.match(await page.locator('#panel-content').innerText(), /tahashiburrahman5@gmail.com/);
  await page.keyboard.press('Escape');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => document.body.classList.contains('standard-mode'), { timeout: 5000 });
  assert.ok(await page.locator('#standard-content').isVisible());
  assert.deepEqual(failures, []); assert.deepEqual(errors, []);
  passed = true;
  console.log('PASS Prefixed static deployment, actual navigation, and live reduced-motion fallback');
} finally {
  await browser.close();
  await writeFile('test-results/deployment-smoke.json', JSON.stringify({date:'2026-12-03',baseURL,passed,requestFailures:failures,pageErrors:errors},null,2));
}
