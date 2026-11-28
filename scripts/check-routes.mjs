import { readdir, readFile, access } from 'node:fs/promises';
import assert from 'node:assert/strict';

const root = new URL('../.vercel/output/static/', import.meta.url);
await access(root);
async function files(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  return (await Promise.all(entries.map(entry => entry.isDirectory()
    ? files(new URL(`${entry.name}/`, directory))
    : new URL(entry.name, directory)))).flat();
}
const all = await files(root);
const htmlFiles = all.filter(file => file.pathname.endsWith('.html'));
const routes = new Set(htmlFiles.map(file => file.pathname.slice(root.pathname.length).replace(/index\.html$/, '').replace(/\.html$/, '').replace(/\/$/, '')).map(route => `/${route}`));
const assets = new Set(all.map(file => `/${file.pathname.slice(root.pathname.length)}`));
const missing = new Set();
let checked = 0;
for (const file of htmlFiles) {
  const html = await readFile(file, 'utf8');
  const route = '/' + file.pathname.slice(root.pathname.length).replace(/index\.html$/, '');
  const canonical = html.match(/<link[^>]*rel="canonical"[^>]*href="([^"]+)"/)?.[1];
  assert(canonical?.startsWith('https://www.lavkushmaurya.in/'), `Wrong canonical on ${route}`);
  assert(!html.includes('astro-error-overlay'), `Error page generated: ${route}`);
  const targets = [...html.matchAll(/(?:href|src)="([^"#]+)"/g)].map(match => match[1]);
  for (const [, srcset] of html.matchAll(/srcset="([^"]+)"/g)) {
    targets.push(...srcset.split(',').map(candidate => candidate.trim().split(/\s+/)[0]));
  }
  for (const targetUrl of targets) {
    const url = new URL(targetUrl.replaceAll('&amp;', '&'), `https://www.lavkushmaurya.in${route}`);
    if (url.origin !== 'https://www.lavkushmaurya.in' || url.pathname.startsWith('/api/')) continue;
    const target = decodeURIComponent(url.pathname).replace(/\/$/, '') || '/';
    if (!routes.has(target) && !assets.has(decodeURIComponent(url.pathname))) missing.add(`${route} -> ${url.pathname}`);
    checked++;
  }
}
assert(!routes.has('/blog/DRAFT'), 'Draft blog entry leaked');
assert(!routes.has('/snippets/SAMPLE'), 'Draft snippet leaked');
console.log(`${htmlFiles.length} HTML pages; ${checked} internal links/assets checked; canonical domain and draft exclusions verified.`);
if (missing.size) { console.error([...missing].join('\n')); process.exitCode = 1; }
else console.log('No missing internal link or asset targets.');
