import type { APIRoute } from 'astro';
import { getPosts, getSnippets, getTags, tagSlug, rssXml, type ContentEntry } from '../../../lib/content';
export async function getStaticPaths() {
  const entries = [...(await getPosts()), ...(await getSnippets())].sort((a, b) => Date.parse(b.data.date) - Date.parse(a.data.date));
  return getTags(entries).map(tag => ({ params: { tag: tag.slug }, props: { entries: entries.filter(entry => entry.data.tags.some(name => tagSlug(name) === tag.slug)) } }));
}
export const GET: APIRoute = ({ props, site, params }) => new Response(rssXml(props.entries as ContentEntry[], site!, `/tags/${params.tag}/feed.xml`), { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
