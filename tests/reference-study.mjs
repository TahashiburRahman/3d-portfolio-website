/** Read-only visual reference study. Does not copy site code or assets. */
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
await mkdir('test-results', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
await page.goto('https://lanternwick.framer.website/', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.getByText('Lighting the lanterns', { exact: true }).waitFor({ state: 'hidden', timeout: 60000 }).catch(() => {});
await page.waitForTimeout(1000);
await page.screenshot({ path: 'test-results/reference-study.png' });
const study = await page.evaluate(() => ({ title: document.title, excerpt: document.body.innerText.slice(0, 7000), canvases: document.querySelectorAll('canvas').length, buttons: [...document.querySelectorAll('button')].map(button => ({ text: button.innerText, label: button.getAttribute('aria-label') })).slice(0, 40) }));
await writeFile('test-results/reference-study.json', JSON.stringify(study, null, 2));
console.log(JSON.stringify(study, null, 2));
await browser.close();
