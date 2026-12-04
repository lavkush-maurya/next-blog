import type { APIRoute } from 'astro';

// Compatibility URL for previously submitted /sitemap.xml addresses.
// The Astro sitemap integration remains the single source of page URLs.
export const prerender = true;
export const GET: APIRoute = ({ site }) => new Response(
  `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><sitemap><loc>${new URL('/sitemap-0.xml', site).href}</loc></sitemap></sitemapindex>`,
  { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
);
