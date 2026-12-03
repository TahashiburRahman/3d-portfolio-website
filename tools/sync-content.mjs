/** Optional authoring helper; this is never needed to run or deploy the website. */
import { readFile, writeFile } from 'node:fs/promises';
import { renderStandardContent } from '../ui.js';

const target = new URL('../index.html', import.meta.url);
const source = await readFile(target, 'utf8');
const main = /(<main\b[^>]*\bid=["']standard-content["'][^>]*>)[\s\S]*?(<\/main>)/;
if (!main.test(source)) throw new Error('The semantic standard-content main element is missing.');
const updated = source.replace(main, (_, opening, closing) => `${opening}\n${renderStandardContent()}\n${closing}`);
if (process.argv.includes('--check')) {
  if (updated !== source) { console.error('HTML content snapshot differs from content.js. Run npm run sync:content.'); process.exitCode = 1; }
  else console.log('HTML content snapshot matches the verified local content.');
} else {
  await writeFile(target, updated, 'utf8');
  console.log('Updated the no-JavaScript portfolio snapshot in index.html.');
}
