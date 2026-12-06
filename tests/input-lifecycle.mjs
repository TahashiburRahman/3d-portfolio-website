/** Real pointer, touch and WebGL lifecycle checks; no provider calls or test mail. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';

const baseURL = process.env.BASE_URL || 'http://127.0.0.1:8000/';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] });
const results = [];
async function check(name, task) {
  try { await task(); results.push({ name, passed: true }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, passed: false, error: error.message }); console.error(`FAIL ${name}: ${error.message}`); }
}
async function ready(page) {
  await page.goto(baseURL, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.body.classList.contains('world-ready'));
  await page.locator('#loader').waitFor({ state: 'hidden' });
}
try {
  const desktop = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const page = await desktop.newPage();
  await ready(page);
  await page.screenshot({ path: 'test-results/desktop-1366.png' });
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'assets/images/social-preview.png' });
  await page.setViewportSize({ width: 1366, height: 768 });
  await check('Scroll direction changes day and night; focused arrow keys zoom', async () => {
    const nightToggle = page.locator('#night-toggle');
    if (await nightToggle.getAttribute('aria-pressed') === 'true') await nightToggle.click();
    assert.equal(await page.evaluate(() => document.elementFromPoint(900, 600)?.id), 'world');
    await page.mouse.move(900, 600);
    await page.mouse.wheel(0, 100);
    await page.waitForFunction(() => document.querySelector('#night-toggle').getAttribute('aria-pressed') === 'true');
    await page.mouse.wheel(0, -100);
    await page.waitForFunction(() => document.querySelector('#night-toggle').getAttribute('aria-pressed') === 'false');

    const label = page.locator('.world-label').first();
    const before = await label.getAttribute('style');
    await page.locator('#world').focus();
    await page.keyboard.press('ArrowUp');
    await page.waitForTimeout(250);
    assert.notEqual(await label.getAttribute('style'), before, 'ArrowUp did not change the camera zoom');
  });
  await check('A real canvas click raycasts a building and starts its visit', async () => {
    await page.locator('#explore-button').click();
    await page.waitForTimeout(1200);
    const label = await page.locator('.world-label[data-destination="about"]').boundingBox();
    const x = label.x + label.width / 2, y = label.y + label.height + 30;
    assert.equal(await page.evaluate(({x,y}) => document.elementFromPoint(x,y)?.id, {x,y}), 'world');
    await page.mouse.click(x, y);
    await page.waitForFunction(() => !document.querySelector('#journey').hidden || document.querySelector('#portfolio-panel').open);
    if (await page.locator('#skip-walk').isVisible()) await page.locator('#skip-walk').click({ timeout: 1500 }).catch(() => {});
    await page.locator('#portfolio-panel').waitFor({ state: 'visible' });
    assert.match(await page.locator('#panel-location').innerText(), /HOME COTTAGE/);
    await page.keyboard.press('Escape');
  });
  await check('WebGL context loss offers HTML and restoration can resume the village', async () => {
    const available = await page.evaluate(() => {
      const gl = document.querySelector('#world').getContext('webgl2');
      const extension = gl.getExtension('WEBGL_lose_context');
      if (!extension) return false;
      window.restoreTestContext = () => extension.restoreContext();
      extension.loseContext(); return true;
    });
    assert.ok(available, 'WEBGL_lose_context extension unavailable in test browser');
    await page.locator('#loader-actions').waitFor({ state: 'visible' });
    await page.locator('#loader-actions [data-standard]').click();
    assert.ok(await page.locator('#standard-content').isVisible());
    await page.waitForTimeout(350);
    await page.evaluate(() => window.restoreTestContext());
    await page.waitForFunction(() => /Graphics are available again/.test(document.querySelector('#toast').textContent));
    await page.locator('[data-world]').click();
    assert.ok(await page.locator('#world').isVisible());
    assert.ok(!await page.locator('#loader').isVisible());
  });
  await check('A moving reroute changes position by no more than one animation frame', async () => {
    await page.locator('#explore-button').click();
    await page.locator('.destination-directory [data-visit="about"]').click();
    await page.waitForTimeout(250);
    const jump = await page.evaluate(() => {
      const marker = document.querySelector('#map-character');
      const read = () => [Number(marker.getAttribute('cx')), Number(marker.getAttribute('cy'))];
      const before = read(); document.querySelector('.destination-directory [data-visit="lab"]').click();
      const after = read(); return Math.hypot(after[0]-before[0],after[1]-before[1]);
    });
    assert.ok(jump <= 0.35, `Reroute position jump ${jump} exceeds one frame`);
    if (await page.locator('#skip-walk').isVisible()) await page.locator('#skip-walk').click({ timeout: 1500 }).catch(() => {});
    await page.locator('#portfolio-panel').waitFor({ state: 'visible' });
    await page.keyboard.press('Escape');
  });
  await desktop.close();

  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const screen = await mobile.newPage();
  await ready(screen);
  await screen.locator('#explore-button').tap();
  await screen.waitForTimeout(1200);
  const session = await screen.context().newCDPSession(screen);
  await check('Touch drag rotates the camera without selecting a building', async () => {
    const before = await screen.locator('#world-labels').innerHTML();
    const y = 660;
    assert.equal(await screen.evaluate(y => document.elementFromPoint(120,y)?.id, y), 'world');
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{x:120,y,id:1}] });
    for (let i = 1; i <= 8; i++) await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{x:120+i*9,y:y+i*2,id:1}] });
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await screen.waitForTimeout(300);
    assert.notEqual(await screen.locator('#world-labels').innerHTML(), before);
    assert.ok(!await screen.locator('#portfolio-panel').isVisible());
    assert.ok(!await screen.locator('#journey').isVisible());
  });
  await check('Two-finger pinch zooms without starting an accidental visit', async () => {
    const before = await screen.locator('#world-labels').innerHTML();
    const y = 660;
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{x:140,y,id:1},{x:250,y,id:2}] });
    for (let i = 1; i <= 8; i++) await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{x:140-i*5,y,id:1},{x:250+i*5,y,id:2}] });
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await screen.waitForTimeout(300);
    assert.notEqual(await screen.locator('#world-labels').innerHTML(), before);
    assert.ok(!await screen.locator('#portfolio-panel').isVisible());
    assert.ok(!await screen.locator('#journey').isVisible());
    await screen.screenshot({ path: 'test-results/mobile-pinched.png' });
  });
  await mobile.close();
} finally { await browser.close(); }
const report = { date: '2026-12-03', baseURL, passed: results.filter(result => result.passed).length, total: results.length, results, note: 'Chrome CDP emulates touch input; this does not replace a physical mobile device performance check.' };
await writeFile('test-results/input-lifecycle-report.json', JSON.stringify(report, null, 2));
console.log(`${report.passed}/${report.total} input/lifecycle checks passed`);
if (report.passed !== report.total) process.exitCode = 1;
