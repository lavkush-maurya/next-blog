import { getDatabase } from './prisma';
import { env, json } from './env';
import { createRedisViews } from './redis-views.mjs';
import { getCollection } from 'astro:content';

let publishedSlugs: Promise<Set<string>> | undefined;
function knownSlugs() {
  return publishedSlugs ??= Promise.all([getCollection('blog'), getCollection('snippets')])
    .then(collections => new Set(collections.flat().filter(entry => !entry.data.draft).map(entry => entry.id)));
}

export async function views(slug?: string, increment = false): Promise<Response> {
  if (slug !== undefined && (!slug || slug.length > 128 || /[\u0000-\u001f]/.test(slug))) {
    return json({ message: 'Invalid slug' }, 400);
  }
  try {
    // Do not let arbitrary requests create unbounded storage records.
    if (slug !== undefined && !(await knownSlugs()).has(slug)) return json({ message: 'Article not found' }, 404);
    const url = env('UPSTASH_REDIS_REST_URL');
    const token = env('UPSTASH_REDIS_REST_TOKEN');
    if (url || token) {
      if (!url || !token) return json({ message: 'View counter is unavailable' }, 503);
      const counter = createRedisViews({ url, token, key: env('VIEWS_REDIS_KEY') || 'portfolio:views:v1' });
      return json({ total: await counter(slug, increment) });
    }
    const db = getDatabase();
    if (!db) return json({ message: 'View counter is unavailable' }, 503);
    if (slug === undefined) {
      const result = await db.views.aggregate({ _sum: { count: true } });
      return json({ total: (result._sum.count ?? 0n).toString() });
    }
    const result = increment
      ? await db.views.upsert({ where: { slug }, create: { slug }, update: { count: { increment: 1 } } })
      : await db.views.findUnique({ where: { slug } });
    return json({ total: result?.count.toString() ?? 0 });
  } catch {
    return json({ message: 'View counter is unavailable' }, 503);
  }
}
