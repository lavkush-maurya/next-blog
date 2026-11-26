import type { APIRoute } from 'astro';
import { views } from '../../../lib/server/views';
export const prerender = false;
export const GET: APIRoute = ({ params }) => views(params.slug ?? '');
export const POST: APIRoute = ({ params }) => views(params.slug ?? '', true);
