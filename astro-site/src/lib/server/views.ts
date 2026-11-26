import { getDatabase } from './prisma';
import { json } from './env';

export async function views(slug?: string, increment = false): Promise<Response> {
  if (slug !== undefined && (!slug || slug.length > 128 || /[\u0000-\u001f]/.test(slug))) {
    return json({ message: 'Invalid slug' }, 400);
  }
  try {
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
