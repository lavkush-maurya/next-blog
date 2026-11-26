import { getCollection, type CollectionEntry } from 'astro:content';

export type ContentEntry = CollectionEntry<'blog'> | CollectionEntry<'snippets'>;
export const POSTS_PER_PAGE = 10;
export async function getPosts() { return published(await getCollection('blog')); }
export async function getSnippets() { return published(await getCollection('snippets')); }
export function published<T extends ContentEntry>(entries: T[]): T[] {
  return entries.filter(entry => !entry.data.draft).sort((a, b) =>
    Date.parse(b.data.date) - Date.parse(a.data.date) || a.id.localeCompare(b.id));
}
export function entryUrl(entry: ContentEntry) {
  return `/${entry.collection}/${entry.id.split('/').map(encodeURIComponent).join('/')}`;
}
export function tagSlug(tag: string) {
  return tag.match(/[A-Z]{2,}(?=[A-Z][a-z]+[0-9]*|\b)|[A-Z]?[a-z]+[0-9]*|[A-Z]|[0-9]+/g)?.map(s => s.toLowerCase()).join('-') || encodeURIComponent(tag.toLowerCase());
}
export function getTags(entries: ContentEntry[]) {
  const tags = new Map<string, { slug: string; name: string; count: number }>();
  for (const entry of entries) {
    for (const slug of new Set(entry.data.tags.map(tagSlug))) {
      const existing = tags.get(slug);
      if (existing) existing.count++;
      else tags.set(slug, { slug, name: entry.data.tags.find(tag => tagSlug(tag) === slug)!, count: 1 });
    }
  }
  return [...tags.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}
export function formatDate(date: string) {
  return new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date));
}
export function readingMinutes(entry: ContentEntry) {
  return Math.max(1, Math.ceil((entry.body || '').split(/\s+/).length / 200));
}

// Read fence annotations without changing the original MDX or requiring a config plugin.
export function codeAnnotations(body = '') {
  const annotations: { title: string; highlights: number[]; numbered: boolean }[] = [];
  let fence = '';
  for (const line of body.split('\n')) {
    const match = line.match(/^\s*(`{3,}|~{3,})(.*)$/);
    if (!match) continue;
    if (fence) {
      if (match[1][0] === fence[0] && match[1].length >= fence.length && !match[2].trim()) fence = '';
      continue;
    }
    fence = match[1];
    const info = match[2].trim();
    const title = info.match(/^\S+?:([^\s]+)/)?.[1] || info.match(/title=["']([^"']+)["']/)?.[1] || '';
    const ranges = info.match(/\{([\d,\s-]+)\}/)?.[1] || '';
    const highlights = ranges.split(',').flatMap(range => {
      const [start, end = start] = range.trim().split('-').map(Number);
      return start > 0 && end >= start && end - start < 10000 ? Array.from({ length: end - start + 1 }, (_, i) => start + i) : [];
    });
    annotations.push({ title, highlights, numbered: /showLineNumbers/.test(info) });
  }
  return annotations;
}

export function rssXml(entries: ContentEntry[], site: URL, feedPath = '/rss.xml') {
  const escape = (value: string) => value.replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]!));
  return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Lavkush Maurya — Blog</title><link>${escape(site.href)}</link><description>Stories about web development, technology, and life.</description><language>en-us</language><atom:link href="${escape(new URL(feedPath, site).href)}" rel="self" type="application/rss+xml"/>${entries.map(entry => {
    const url = escape(new URL(entryUrl(entry), site).href);
    return `<item><title>${escape(entry.data.title)}</title><link>${url}</link><guid isPermaLink="true">${url}</guid><pubDate>${new Date(entry.data.date).toUTCString()}</pubDate><description>${escape(entry.data.summary)}</description>${entry.data.tags.map(tag => `<category>${escape(tag)}</category>`).join('')}</item>`;
  }).join('')}</channel></rss>`;
}
