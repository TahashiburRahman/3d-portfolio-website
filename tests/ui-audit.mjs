/** Isolated HTML/UI accessibility audit; blocks the world entrypoint deliberately. */
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { mkdir, writeFile } from 'node:fs/promises';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
const page = await context.newPage();
await page.route('**/main.js', route => route.abort());
await page.goto('http://127.0.0.1:8000/', { waitUntil: 'networkidle' });
await page.evaluate(async () => { const { UI } = await import('/ui.js'); window.auditUI = new UI(); window.auditUI.setMode(true); });
await mkdir('test-results', { recursive: true });
const standard = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
await page.evaluate(() => { window.auditUI.setReady(); window.auditUI.setMode(false); window.auditUI.openPanel('contact'); });
const dialog = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
const report = { standard: standard.violations, contactDialog: dialog.violations };
await writeFile('test-results/ui-accessibility.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(Object.fromEntries(Object.entries(report).map(([key, violations]) => [key, violations.map(item => ({ id: item.id, impact: item.impact, nodes: item.nodes.map(node => ({ target: node.target, summary: node.failureSummary })) }))])), null, 2));
await browser.close();
