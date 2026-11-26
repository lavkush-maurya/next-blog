import type { APIRoute } from 'astro';
import { getPosts, rssXml } from '../lib/content';
export const GET: APIRoute = async ({ site }) => new Response(rssXml(await getPosts(), site!), { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
