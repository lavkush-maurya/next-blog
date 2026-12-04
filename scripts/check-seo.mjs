import { readdir, readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const root = new URL('../.vercel/output/static/', import.meta.url);
const origin = 'https://www.lavkushmaurya.in';
async function walk(dir) {
  return (await Promise.all((await readdir(dir, { withFileTypes: true })).map(entry =>
    entry.isDirectory() ? walk(new URL(`${entry.name}/`, dir)) : new URL(entry.name, dir)))).flat();
}
const files = await walk(root);
let pages = 0, articles = 0;
const canonicals = new Set();
const indexable = new Set();
for (const file of files.filter(file => file.pathname.endsWith('.html'))) {
  const html = await readFile(file, 'utf8');
  const label = file.pathname.slice(root.pathname.length);
  const canonicalTags = [...html.matchAll(/<link\b[^>]*rel="canonical"[^>]*>/g)];
  assert.equal(canonicalTags.length, 1, `One canonical required: ${label}`);
  const canonical = new URL(canonicalTags[0][0].match(/href="([^"]+)"/)[1]);
  assert.equal(canonical.origin, origin, label);
  assert.equal(canonical.search, '', label);
  canonicals.add(canonical.href);
  if (!/name="robots"[^>]*content="[^"]*noindex/.test(html)) indexable.add(canonical.href);
  for (const name of ['description', 'robots', 'twitter:title', 'twitter:description', 'twitter:image']) {
    assert(new RegExp(`<meta[^>]*name="${name}"[^>]*content="[^"]+"`).test(html), `${name}: ${label}`);
  }
  assert(/<title>[^<]+<\/title>/.test(html), `Title: ${label}`);
  assert(/<html[^>]+lang="en-IN"/.test(html), `Language: ${label}`);
  const schemas = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
    .flatMap(match => { const schema = JSON.parse(match[1]); return schema['@graph'] || [schema]; });
  assert(schemas.length > 0, `Structured data: ${label}`);
  if (html.includes('data-article')) {
    const article = schemas.find(schema => schema['@type'] === 'BlogPosting');
    assert(article?.author?.name && Number.isFinite(Date.parse(article.datePublished)), `Article authorship/date: ${label}`);
    assert(schemas.some(schema => schema['@type'] === 'BreadcrumbList'), `Breadcrumbs: ${label}`);
    assert(html.includes('content="article"'), `Article social type: ${label}`);
    articles++;
  }
  if (/^(404(?:\/index)?\.html|todo\/index\.html)$/.test(label)) assert(html.includes('noindex, follow'), `Noindex: ${label}`);
  if (label === 'blog/page/1/index.html') assert.equal(canonical.pathname, '/blog/');
  if (label === 'about/index.html' || label === 'resume/index.html') assert(schemas.some(schema => schema['@type'] === 'ProfilePage'), `Profile schema: ${label}`);
  pages++;
}
const sitemapFiles = files.filter(file => /\/sitemap-\d+\.xml$/.test(file.pathname));
assert(sitemapFiles.length > 0, 'Generated sitemap missing');
const listed = new Set();
for (const file of sitemapFiles) {
  const xml = await readFile(file, 'utf8');
  for (const [, loc] of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const url = new URL(loc);
    assert(!listed.has(loc), `Duplicate sitemap URL: ${loc}`);
    listed.add(loc);
    assert.equal(url.origin, origin);
    assert(canonicals.has(url.href), `Sitemap must match a canonical: ${loc}`);
    assert(!/^\/(404(?:\.html)?|todo|blog\/page\/1)\/?$/.test(url.pathname), `Excluded sitemap URL: ${loc}`);
  }
}
for (const url of indexable) assert(listed.has(url), `Indexable page missing from sitemap: ${url}`);
for (const filename of ['sitemap.xml', 'sitemap-index.xml']) {
  const xml = await readFile(new URL(filename, root), 'utf8');
  assert(xml.includes('<sitemapindex '), `Invalid sitemap index: ${filename}`);
  const children = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  for (const file of sitemapFiles) assert(children.includes(`${origin}/${file.pathname.slice(root.pathname.length)}`), `Missing sitemap chunk in ${filename}`);
}
console.log(`${listed.size} indexable canonical URLs covered by both sitemap entry points.`);
const robots = await readFile(new URL('robots.txt', root), 'utf8');
assert(/User-agent: \*\s+Allow: \/\s+Disallow: \/api\//.test(robots), 'Public crawler access/API exclusion');
assert(robots.includes(`Sitemap: ${origin}/sitemap-index.xml`), 'Sitemap discovery');
console.log(`SEO checks passed: ${pages} pages, ${articles} articles, metadata, JSON-LD, canonicals, sitemap and robots.txt.`);
