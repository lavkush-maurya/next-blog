import type { APIRoute } from 'astro';
import { githubRepository } from '../../lib/server/github';
export const prerender = false;
export const GET: APIRoute = ({ url }) => githubRepository(url);
