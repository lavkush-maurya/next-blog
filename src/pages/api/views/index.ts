import type { APIRoute } from 'astro';
import { views } from '../../../lib/server/views';
export const prerender = false;
export const GET: APIRoute = () => views();
