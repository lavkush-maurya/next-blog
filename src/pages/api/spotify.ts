import type { APIRoute } from 'astro';
import { nowPlaying } from '../../lib/server/spotify';
export const prerender = false;
export const GET: APIRoute = () => nowPlaying();
