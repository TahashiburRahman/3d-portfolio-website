/** Checks local HTML/CSS/module links without requiring a browser or build. */
import { readFile, stat, readdir, writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname, extname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const files = [];
async function walk(folder) {
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    if (['node_modules', '.git', 'test-results'].includes(entry.name)) continue;
    const path = resolve(folder, entry.name);
    if (entry.isDirectory()) await walk(path);
    else files.push(path);
  }
}
await walk(root);
const errors = [];
let linksChecked = 0;
for (const file of files.filter(file => ['.html', '.css', '.js'].includes(extname(file)) && !relative(root, file).startsWith('vendor'))) {
  const source = await readFile(file, 'utf8');
  const patterns = extname(file) === '.html' ? [/(?:src|href)=["']([^"']+)["']/g] : extname(file) === '.css' ? [/url\(["']?([^\s"')]+)["']?\)/g] : [/(?:from\s*|import\s*(?:\(\s*)?)["'](\.[^"']+)["']/g];
  for (const pattern of patterns) for (const match of source.matchAll(pattern)) {
    const value = match[1];
    if (/^(?:[a-z]+:|#|\/\/)/i.test(value)) continue;
    const target = resolve(dirname(file), value.split(/[?#]/)[0]);
    linksChecked++;
    try { await stat(target); }
    catch { errors.push(`${relative(root, file)} → ${value}`); }
  }
}
const runtimeFiles = files.filter(file => !/^(?:tests|tools|test-results|node_modules)[\\/]/.test(relative(root, file)) && !/(?:package(?:-lock)?\.json|\.md$|\.txt$|\.gitignore$)/.test(file));
const bytes = (await Promise.all(runtimeFiles.map(file => stat(file)))).reduce((sum, file) => sum + file.size, 0);
const report = { linksChecked, errors, runtimeFiles: runtimeFiles.length, runtimeBytes: bytes, runtimeMiB: +(bytes / 1024 / 1024).toFixed(3), note: 'All runtime files, not just the initial network payload. No Lighthouse score is inferred.' };
await mkdir(resolve(root, 'test-results'), { recursive: true });
await writeFile(resolve(root, 'test-results/static-assets.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (errors.length) process.exitCode = 1;
