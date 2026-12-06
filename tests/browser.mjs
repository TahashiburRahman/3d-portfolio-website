/** Browser acceptance checks. All contact requests are intercepted; no mail is sent. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { mkdir, writeFile } from 'node:fs/promises';

const baseURL = process.env.BASE_URL || 'http://127.0.0.1:8000/';
await mkdir('test-results', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] });
const results = [];
const testProcessId = process.pid;
await writeFile('test-results/browser-process.json', JSON.stringify({ pid: testProcessId }));
const consoleErrors = [];
const failures = [];
const externalRequests = new Set();
let totalBytes = 0;
async function check(name, task) {
  const start = Date.now();
  try {
    await task();
    results.push({ name, passed: true, durationMs: Date.now() - start });
    console.log(`PASS ${name}`);
  } catch (error) {
    results.push({ name, passed: false, durationMs: Date.now() - start, error: error.message });
    console.error(`FAIL ${name}: ${error.message}`);
    // Keep later independent checks usable when a failed assertion leaves a dialog open.
    await page?.evaluate(() => document.querySelector('#portfolio-panel')?.close()).catch(() => {});
  }
}
async function ready(page) {
  await page.waitForFunction(() => document.body.classList.contains('world-ready'), { timeout: 30000 });
  await page.locator('#loader').waitFor({ state: 'hidden', timeout: 30000 });
}
async function openDestination(page, id) {
  await closePanel(page);
  const direct = page.locator(`.destination-directory [data-visit="${id}"]`);
  if (await direct.isVisible()) await direct.click();
  else {
    // Visible HTML label and mini-map destinations call the same navigation action.
    await page.evaluate(destination => document.querySelector(`[data-visit="${destination}"]`).click(), id);
  }
  const skip = page.locator('#skip-walk');
  if (await skip.isVisible()) await skip.click({ timeout: 1500 }).catch(() => {}); // Natural arrival may win this race.
  await page.locator('#portfolio-panel').waitFor({ state: 'visible', timeout: 15000 });
}
async function closePanel(page) {
  if (await page.locator('#portfolio-panel').isVisible()) {
    await page.keyboard.press('Escape');
    await page.locator('#portfolio-panel').waitFor({ state: 'hidden' });
  }
}
const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
// No test path may deliver real email, even after a failed assertion.
await context.route('https://formspree.io/**', route => route.abort('blockedbyclient'));
const page = await context.newPage();
page.on('pageerror', error => consoleErrors.push(error.message));
page.on('console', message => { if (message.type() === 'error' && !message.location().url.startsWith('https://formspree.io/')) consoleErrors.push(message.text()); });
page.on('requestfailed', request => failures.push({ url: request.url(), error: request.failure()?.errorText }));
page.on('request', request => { if (!request.url().startsWith(new URL(baseURL).origin)) externalRequests.add(request.url()); });
page.on('response', async response => { try { totalBytes += (await response.body()).length; } catch {} });

await check('Initial scene and real loader complete', async () => {
  await page.goto(baseURL, { waitUntil: 'networkidle' });
  await ready(page);
  assert.ok(await page.locator('#world').isVisible());
  assert.ok(await page.locator('#intro-title').isVisible());
  assert.equal(await page.locator('#loading-percent').textContent(), '100%');
  await page.screenshot({ path: 'test-results/desktop-1366.png' });
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'assets/images/social-preview.png' });
  await page.setViewportSize({ width: 1366, height: 768 });
});

await check('Intro heading fits a translucent blurred panel at compact desktop widths', async () => {
  await page.setViewportSize({ width: 965, height: 690 });
  const intro = page.locator('#intro');
  const metrics = await intro.evaluate(element => {
    const heading = element.querySelector('h1'), panel = getComputedStyle(element, '::before');
    return {
      headingWidth: heading.clientWidth,
      headingScrollWidth: heading.scrollWidth,
      backgroundAlpha: parseFloat(panel.backgroundColor.slice(panel.backgroundColor.lastIndexOf(',') + 1)),
      backdropFilter: panel.backdropFilter,
    };
  });
  assert.ok(metrics.headingScrollWidth <= metrics.headingWidth, 'Intro heading overflows its panel');
  assert.ok(metrics.backgroundAlpha < 0.7, `Panel is too opaque: ${metrics.backgroundAlpha}`);
  assert.match(metrics.backdropFilter, /blur\(18px\)/);
  await page.screenshot({ path: 'test-results/intro-fit-965.png' });
  const nightToggle = page.locator('#night-toggle');
  if (await nightToggle.getAttribute('aria-pressed') === 'true') await nightToggle.click();
  await nightToggle.click();
  await page.waitForFunction(() => document.querySelector('#night-toggle').getAttribute('aria-pressed') === 'true');
  const nightPanel = await intro.evaluate(element => {
    const style = getComputedStyle(element, '::before');
    return { alpha: parseFloat(style.backgroundColor.slice(style.backgroundColor.lastIndexOf(',') + 1)), blur: style.backdropFilter };
  });
  assert.ok(nightPanel.alpha < 0.55, `Night panel is too opaque: ${nightPanel.alpha}`);
  assert.match(nightPanel.blur, /blur\(18px\)/);
  await page.screenshot({ path: 'test-results/intro-fit-965-night.png' });
  await nightToggle.click();
  await page.waitForFunction(() => document.querySelector('#night-toggle').getAttribute('aria-pressed') === 'false');
  for (const width of [768, 390]) {
    await page.setViewportSize({ width, height: width < 600 ? 844 : 1024 });
    const headingWidths = await intro.locator('h1').evaluate(element => ({ content: element.clientWidth, text: element.scrollWidth }));
    assert.ok(headingWidths.text <= headingWidths.content, `Intro heading overflows at ${width}px`);
  }
  await page.setViewportSize({ width: 1366, height: 768 });
});

await check('Scene labels use loaded fonts, readable sizing, and visible borders', async () => {
  await page.evaluate(() => document.fonts.load('700 16px Manrope'));
  const label = page.locator('.world-label').first();
  const desktop = await label.evaluate(element => {
    const style = getComputedStyle(element);
    return { fontFamily: style.fontFamily, fontSize: parseFloat(style.fontSize), borderStyle: style.borderTopStyle, borderWidth: parseFloat(style.borderTopWidth), color: style.color, backgroundColor: style.backgroundColor };
  });
  assert.match(desktop.fontFamily, /Manrope/);
  assert.ok(desktop.fontSize >= 11);
  assert.equal(desktop.borderStyle, 'solid');
  assert.ok(desktop.borderWidth >= 1);
  const nightToggle = page.locator('#night-toggle');
  if (await nightToggle.getAttribute('aria-pressed') === 'true') await nightToggle.click();
  await nightToggle.click();
  await page.waitForFunction(() => document.querySelector('#night-toggle').getAttribute('aria-pressed') === 'true');
  const night = await label.evaluate(element => {
    const style = getComputedStyle(element);
    return { color: style.color, backgroundColor: style.backgroundColor };
  });
  assert.notEqual(night.backgroundColor, desktop.backgroundColor);
  assert.notEqual(night.color, desktop.color);
  await nightToggle.click();
  await page.waitForFunction(() => document.querySelector('#night-toggle').getAttribute('aria-pressed') === 'false');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(100);
  const mobileSize = await label.evaluate(element => parseFloat(getComputedStyle(element).fontSize));
  assert.ok(mobileSize >= 9.5, `Mobile label font was ${mobileSize}px`);
  const overlaps = await page.locator('.world-label:visible').evaluateAll(elements => {
    const boxes = elements.map(element => element.getBoundingClientRect());
    const result = [];
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      if (boxes[i].left < boxes[j].right && boxes[i].right > boxes[j].left && boxes[i].top < boxes[j].bottom && boxes[i].bottom > boxes[j].top) result.push([i, j]);
    }
    return result;
  });
  assert.deepEqual(overlaps, [], 'Mobile destination labels overlap');
  const introOverlaps = await page.locator('.world-label:visible').evaluateAll(elements => {
    const intro = document.querySelector('.intro');
    if (Number(getComputedStyle(intro).opacity) <= 0.05) return [];
    const bounds = intro.getBoundingClientRect();
    const panel = { left: bounds.left - 24, right: bounds.right + 24, top: bounds.top - 20, bottom: bounds.bottom + 22 };
    return elements.filter(element => {
      const box = element.getBoundingClientRect();
      return box.left < panel.right && box.right > panel.left && box.top < panel.bottom && box.bottom > panel.top;
    }).map(element => element.dataset.destination);
  });
  assert.deepEqual(introOverlaps, [], 'Mobile destination labels overlap the intro panel');
  await page.setViewportSize({ width: 1366, height: 768 });
});

await check('All eight destination panels and Escape focus recovery', async () => {
  await page.locator('#explore-button').click();
  for (const id of ['about', 'skills', 'projects', 'experience', 'education', 'lab', 'services', 'contact']) {
    await openDestination(page, id);
    assert.ok((await page.locator('#panel-content').innerText()).length > 60, `${id} panel empty`);
    assert.ok(await page.locator('#panel-title').isVisible());
    assert.ok(await page.evaluate(() => document.querySelector('#portfolio-panel').contains(document.activeElement)), `${id}: focus outside dialog`);
    await closePanel(page);
  }
});

await check('Walking follows a route and can be redirected without teleporting', async () => {
  await closePanel(page);
  const readPosition = () => page.locator('#map-character').evaluate(element => ({ x: Number(element.getAttribute('cx')), z: Number(element.getAttribute('cy')) }));
  await page.locator('.destination-directory [data-visit="about"]').click();
  await page.locator('#journey').waitFor({ state: 'visible' });
  const first = await readPosition();
  await page.waitForTimeout(250);
  const moving = await readPosition();
  assert.ok(Math.hypot(moving.x - first.x, moving.z - first.z) > 0.01, 'Character did not advance');
  const redirected = await page.evaluate(() => {
    const marker = document.querySelector('#map-character');
    const read = () => ({ x: Number(marker.getAttribute('cx')), z: Number(marker.getAttribute('cy')) });
    const before = read();
    document.querySelector('.destination-directory [data-visit="lab"]').click();
    return { before, after: read() };
  });
  // The marker can trail the last drawn character frame; allow at most a short animation step.
  assert.ok(Math.hypot(redirected.after.x - redirected.before.x, redirected.after.z - redirected.before.z) <= 0.35, 'Character teleported on reroute');
  assert.match(await page.locator('#journey-text').textContent(), /innovation lab/i);
  await page.locator('#portfolio-panel').waitFor({ state: 'visible', timeout: 30000 });
  assert.match(await page.locator('#panel-location').textContent(), /INNOVATION LAB/);
  await closePanel(page);
});

await check('Project search, filter, empty results, and case study', async () => {
  await openDestination(page, 'projects');
  const panel = page.locator('#portfolio-panel');
  const search = panel.locator('input[type="search"]');
  const before = await panel.locator('.project-card:visible').count();
  assert.ok(before >= 6);
  await search.fill('job');
  assert.equal(await panel.locator('.project-card:visible').count(), 1);
  await search.fill('no-such-project-9999');
  assert.equal(await panel.locator('.project-card:visible').count(), 0);
  assert.ok(await panel.locator('.empty-projects').isVisible());
  await search.fill('');
  const category = panel.locator('[data-filter]:not([data-filter="all"])').first();
  await category.click();
  assert.ok(await category.getAttribute('aria-pressed') === 'true' || (await category.getAttribute('class')).includes('active'));
  const visible = await panel.locator('.project-card:visible').count();
  assert.ok(visible > 0 && visible <= before);
  const detail = panel.locator('details').first();
  await detail.locator('summary').click();
  assert.ok(await detail.getAttribute('open') !== null);
  await closePanel(page);
});

await check('Day/night lighting control and preference persistence', async () => {
  const day = await page.locator('#world').screenshot();
  await page.locator('#night-toggle').click();
  assert.equal(await page.locator('#night-toggle').getAttribute('aria-pressed'), 'true');
  await page.waitForTimeout(1600);
  const night = await page.locator('#world').screenshot();
  assert.ok(!day.equals(night), 'Canvas did not change with lighting');
  await page.screenshot({ path: 'test-results/night-1366.png' });
  await page.reload({ waitUntil: 'networkidle' });
  await ready(page);
  assert.equal(await page.locator('#night-toggle').getAttribute('aria-pressed'), 'true');
  await page.locator('#night-toggle').click();
});

await check('Opt-in ambient audio changes from daytime birds to nighttime crickets', async () => {
  assert.equal(await page.locator('#sound-toggle').getAttribute('aria-pressed'), 'false');
  await page.evaluate(() => {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    const originalCreateOscillator = AudioContext.prototype.createOscillator;
    window.__startedAudioFrequencies = [];
    AudioContext.prototype.createOscillator = function () {
      const oscillator = originalCreateOscillator.call(this);
      const originalSetFrequency = oscillator.frequency.setValueAtTime.bind(oscillator.frequency);
      oscillator.frequency.setValueAtTime = (frequency, ...args) => {
        oscillator.__testFrequency = frequency;
        return originalSetFrequency(frequency, ...args);
      };
      const originalStart = oscillator.start.bind(oscillator);
      oscillator.start = (...args) => {
        window.__startedAudioFrequencies.push(oscillator.__testFrequency ?? oscillator.frequency.value);
        return originalStart(...args);
      };
      return oscillator;
    };
  });
  await page.locator('#sound-toggle').click();
  assert.equal(await page.locator('#sound-toggle').getAttribute('aria-pressed'), 'true');
  await page.locator('#night-toggle').click();
  await page.waitForFunction(() => window.__startedAudioFrequencies.some(frequency => frequency > 4000), null, { timeout: 5000 });
  await page.locator('#night-toggle').click();
  await page.waitForFunction(() => window.__startedAudioFrequencies.some(frequency => frequency >= 1800 && frequency < 3500), null, { timeout: 5000 });
  await page.locator('#sound-toggle').click();
  assert.equal(await page.locator('#sound-toggle').getAttribute('aria-pressed'), 'false');
});

await check('Camera drag, scroll lighting, arrow zoom, and reset stay functional', async () => {
  const initial = await page.locator('#world-labels').innerHTML();
  await page.mouse.move(900, 420);
  await page.mouse.down();
  await page.mouse.move(1060, 450, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  assert.notEqual(await page.locator('#world-labels').innerHTML(), initial);
  assert.ok(!await page.locator('#portfolio-panel').isVisible(), 'Dragging opened a building');
  const nightToggle = page.locator('#night-toggle');
  if (await nightToggle.getAttribute('aria-pressed') === 'true') await nightToggle.click();
  const label = page.locator('.world-label').first();
  const before = await label.getAttribute('style');
  await page.locator('#world').focus();
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(250);
  assert.notEqual(await label.getAttribute('style'), before, 'ArrowUp did not zoom the camera');
  await page.mouse.move(900, 420);
  await page.mouse.wheel(0, 100);
  await page.waitForFunction(() => document.querySelector('#night-toggle').getAttribute('aria-pressed') === 'true');
  await page.mouse.wheel(0, -100);
  await page.waitForFunction(() => document.querySelector('#night-toggle').getAttribute('aria-pressed') === 'false');
  await page.locator('#reset-camera').click();
});

await check('Expanded mini-map shows named areas and interactive destinations', async () => {
  await page.locator('#map-toggle').click();
  assert.ok(await page.locator('#mini-map').isVisible());
  assert.match(await page.locator('#map-regions').textContent(), /PINE RIDGE.*WOODLAND.*MEADOW.*RIVER GARDEN/);
  assert.ok(await page.locator('#map-buildings').locator('a,button,[role="button"]').count() >= 8);
  await page.screenshot({ path: 'test-results/expanded-map.png' });
  await page.locator('#map-buildings [data-destination="education"]').click();
  if (await page.locator('#skip-walk').isVisible()) await page.locator('#skip-walk').click({ timeout: 1500 }).catch(() => {});
  await page.locator('#portfolio-panel').waitFor({ state: 'visible', timeout: 15000 });
  assert.match(await page.locator('#panel-content').innerText(), /Bangladesh University/);
  await closePanel(page);
  await page.locator('#map-close').click();
  assert.ok(!await page.locator('#mini-map').isVisible());
});

await check('Fullscreen control enters and exits or explains browser limitation', async () => {
  await page.locator('#fullscreen-toggle').click();
  await page.waitForTimeout(200);
  const entered = await page.evaluate(() => Boolean(document.fullscreenElement));
  if (entered) {
    await page.locator('#fullscreen-toggle').click();
    await page.waitForFunction(() => !document.fullscreenElement);
  } else assert.match(await page.locator('#toast').innerText(), /unavailable/i);
});

await check('Keyboard navigation and native dialog focus are contained', async () => {
  await openDestination(page, 'about');
  for (let i = 0; i < 16; i++) {
    await page.keyboard.press('Tab');
    // Native modal dialogs may move focus into browser chrome; background controls remain inert.
    assert.ok(await page.evaluate(() => document.activeElement === document.body || document.querySelector('#portfolio-panel').contains(document.activeElement)));
  }
  await closePanel(page);
  assert.ok(await page.evaluate(() => document.activeElement !== document.body));
});

await check('Contact validation, intercepted failure, and confirmed response', async () => {
  await openDestination(page, 'contact');
  const form = page.locator('#portfolio-panel form');
  const submit = form.locator('[type="submit"]');
  await submit.click();
  assert.equal(await form.evaluate(element => element.checkValidity()), false);
  for (const [name, value] of Object.entries({ name: 'Acceptance test', email: 'test@example.com', subject: 'Browser verification', message: 'This request is intercepted locally and is never sent.' })) {
    await form.locator(`[name="${name}"]`).fill(value);
  }
  let intercepted = 0;
  await page.route('https://formspree.io/**', route => { intercepted++; return route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"Intercepted test failure"}' }); });
  await submit.click();
  await page.waitForTimeout(500);
  assert.ok(intercepted > 0, 'Form request was not intercepted');
  assert.ok(await form.locator('.form-status.error').isVisible());
  await page.unroute('https://formspree.io/**');
  await page.route('https://formspree.io/**', route => { intercepted++; return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
  await submit.click();
  await page.waitForTimeout(300);
  assert.ok(await form.locator('.form-status.success').isVisible());
  await page.unroute('https://formspree.io/**');
  const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  await writeFile('test-results/accessibility-dialog.json', JSON.stringify(audit.violations, null, 2));
  assert.deepEqual(audit.violations.map(item => ({ id: item.id, impact: item.impact, count: item.nodes.length })), []);
  await closePanel(page);
});

await check('Direct section fragment opens the intended content', async () => {
  await page.goto(`${baseURL}#education`, { waitUntil: 'networkidle' });
  await ready(page);
  await page.locator('#portfolio-panel').waitFor({ state: 'visible', timeout: 15000 });
  assert.match(await page.locator('#panel-content').innerText(), /Bangladesh University/);
  await closePanel(page);
});

await check('Shareable project fragment opens its real case study', async () => {
  await page.goto(`${baseURL}#project/laravel-ecommerce`, { waitUntil: 'networkidle' });
  await ready(page);
  await page.locator('#portfolio-panel').waitFor({ state: 'visible' });
  assert.ok(await page.locator('#portfolio-panel [data-project="laravel-ecommerce"] details').getAttribute('open') !== null);
  await closePanel(page);
});

await check('Standard portfolio has all essential sections', async () => {
  await page.locator('.standard-switch').click();
  assert.ok(await page.locator('#standard-content').isVisible());
  for (const id of ['about', 'skills', 'projects', 'experience', 'education', 'lab', 'services', 'contact']) assert.ok(await page.locator(`#${id}`).isVisible(), `${id} unavailable`);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await page.locator('.main-nav [data-visit="projects"]').click();
  await page.waitForFunction(() => document.querySelector('.main-nav [data-visit="projects"]').getAttribute('aria-current') === 'location');
  await page.screenshot({ path: 'test-results/standard-portfolio.png', fullPage: true });
});

await check('Automated accessibility: standard portfolio WCAG 2.2 AA', async () => {
  const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  await writeFile('test-results/accessibility-standard.json', JSON.stringify(audit.violations, null, 2));
  assert.deepEqual(audit.violations.map(item => ({ id: item.id, impact: item.impact, count: item.nodes.length })), []);
});

for (const [width, height] of [[360, 800], [390, 844], [768, 1024], [1920, 1080]]) {
  await check(`Responsive scene and content at ${width} × ${height}`, async () => {
    const responsive = await browser.newContext({ viewport: { width, height }, hasTouch: width < 800, isMobile: width < 600 });
    const screen = await responsive.newPage();
    await screen.goto(baseURL, { waitUntil: 'networkidle' });
    await ready(screen);
    assert.equal(await screen.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await screen.screenshot({ path: `test-results/viewport-${width}.png` });
    if (width < 600) {
      await screen.locator('#menu-toggle').tap();
      await screen.locator('#main-navigation [data-visit="projects"]').tap();
      if (await screen.locator('#skip-walk').isVisible()) await screen.locator('#skip-walk').tap({ timeout: 1500 }).catch(() => {});
      await screen.locator('#portfolio-panel').waitFor({ state: 'visible', timeout: 15000 });
      assert.equal(await screen.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      await screen.screenshot({ path: `test-results/mobile-projects-${width}.png` });
      await closePanel(screen);
      await screen.locator('.standard-switch').click();
      await screen.screenshot({ path: `test-results/mobile-standard-${width}.png`, fullPage: true });
    }
    await responsive.close();
  });
}

await check('JavaScript-disabled fallback', async () => {
  const fallback = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const screen = await fallback.newPage();
  await screen.goto(baseURL);
  assert.ok(await screen.locator('#standard-content').isVisible());
  assert.ok(await screen.locator('#projects').isVisible());
  assert.ok(await screen.locator('a[href="mailto:tahashiburrahman5@gmail.com"]').count() > 0);
  assert.equal(await screen.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await fallback.close();
});

await check('Reduced-motion default is accessible standard portfolio', async () => {
  const reduced = await browser.newContext({ reducedMotion: 'reduce' });
  const screen = await reduced.newPage();
  await screen.goto(baseURL, { waitUntil: 'networkidle' });
  assert.ok(await screen.locator('#standard-content').isVisible());
  await reduced.close();
});

await check('Unavailable WebGL falls back to usable HTML', async () => {
  const fallback = await browser.newContext();
  await fallback.addInitScript(() => {
    const native = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, ...args) { return /webgl/i.test(type) ? null : native.call(this, type, ...args); };
  });
  const screen = await fallback.newPage();
  await screen.goto(baseURL, { waitUntil: 'networkidle' });
  const continueButton = screen.locator('#loader-actions [data-standard]');
  if (await continueButton.isVisible()) await continueButton.click();
  assert.ok(await screen.locator('#standard-content').isVisible());
  await fallback.close();
});

await check('Missing Three.js asset preserves HTML content', async () => {
  const fallback = await browser.newContext();
  await fallback.route('**/vendor/three.module.min.js', route => route.abort('failed'));
  const screen = await fallback.newPage();
  await screen.goto(baseURL, { waitUntil: 'networkidle' });
  await screen.locator('#loader-actions [data-standard]').click();
  await screen.locator('#loader').waitFor({ state: 'hidden' });
  assert.ok(await screen.locator('#standard-content').isVisible());
  assert.ok(await screen.locator('#contact').isVisible());
  await fallback.close();
});

await check('A missing profile asset degrades to usable portfolio content', async () => {
  const fallback = await browser.newContext();
  await fallback.route('**/assets/images/tahashibur-rahman.jpeg', route => route.abort('failed'));
  const screen = await fallback.newPage();
  await screen.goto(`${baseURL}#about`, { waitUntil: 'networkidle' });
  await ready(screen);
  assert.match(await screen.locator('#panel-content').innerText(), /Tahashibur Rahman/);
  await fallback.close();
});

await check('Enabling reduced motion at runtime switches to standard portfolio', async () => {
  const fallback = await browser.newContext();
  const screen = await fallback.newPage();
  await screen.goto(baseURL, { waitUntil: 'networkidle' });
  await ready(screen);
  await screen.emulateMedia({ reducedMotion: 'reduce' });
  await screen.waitForFunction(() => document.body.classList.contains('standard-mode'));
  assert.ok(await screen.locator('#standard-content').isVisible());
  await fallback.close();
});

await check('Unavailable localStorage does not break exploration', async () => {
  const fallback = await browser.newContext();
  await fallback.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Test denied storage', 'SecurityError'); } });
  });
  const screen = await fallback.newPage();
  await screen.goto(baseURL, { waitUntil: 'networkidle' });
  await ready(screen);
  await screen.locator('#night-toggle').click();
  assert.equal(await screen.locator('#night-toggle').getAttribute('aria-pressed'), 'true');
  await fallback.close();
});

await check('Runtime uses local assets and reports no unexpected errors', async () => {
  assert.deepEqual(consoleErrors, []);
  assert.deepEqual(failures, []);
  assert.deepEqual([...externalRequests].filter(url => !url.startsWith('https://formspree.io/')), []);
});
await browser.close();
const report = { date: '2026-12-03', baseURL, browser: 'Installed desktop Chrome, headless, software WebGL allowed', passed: results.filter(item => item.passed).length, total: results.length, results, consoleErrors, requestFailures: failures, totalResponseBytesAcrossAllTests: totalBytes, caveats: ['Intercepted form success validates UI behavior, not actual provider delivery.', 'Software-rendered desktop browser emulation does not establish physical mobile GPU performance.', 'No Lighthouse or frame-rate score is inferred.'] };
await writeFile('test-results/browser-report.json', JSON.stringify(report, null, 2));
console.log(`${report.passed}/${report.total} browser checks passed`);
if (report.passed !== report.total) process.exitCode = 1;
