import type { APIRoute } from 'astro';
import { views } from '../../../lib/server/views';
import { json } from '../../../lib/server/env';
export const prerender = false;
export const GET: APIRoute = ({ params }) => views(params.slug ?? '');
export const POST: APIRoute = ({ params, request, url }) => {
  const origin = request.headers.get('origin');
  if ((origin && origin !== url.origin) || request.headers.get('sec-fetch-site') === 'cross-site') {
    return json({ message: 'Cross-site writes are not allowed' }, 403);
  }
  return views(params.slug ?? '', true);
};
