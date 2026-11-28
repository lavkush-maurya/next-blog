/** Persistent counters over Upstash's REST API. Credentials never reach the browser. */
export function createRedisViews({ url, token, key = 'portfolio:views:v1', fetcher = fetch }) {
  const endpoint = new URL(url);
  if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password) throw new Error('Invalid Redis endpoint');
  const count = value => {
    if (value === null) return 0n;
    if (typeof value === 'number' && !Number.isSafeInteger(value)) throw new Error('Invalid count');
    if (!/^[0-9]+$/.test(String(value))) throw new Error('Invalid count');
    return BigInt(value);
  };
  async function command(args) {
    const response = await fetcher(endpoint.href, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
      redirect: 'error',
    });
    if (!response.ok) throw new Error('Counter storage unavailable');
    const data = await response.json();
    if (data.error || !Object.hasOwn(data, 'result')) throw new Error('Counter storage error');
    return data.result;
  }
  return async (slug, increment = false) => {
    // One atomic command per article view; never retry an uncertain write.
    if (slug !== undefined) return count(await command(increment
      ? ['HINCRBY', key, slug, 1]
      : ['HGET', key, slug])).toString();
    const values = await command(['HVALS', key]);
    if (!Array.isArray(values)) throw new Error('Invalid totals');
    return values.reduce((sum, value) => sum + count(value), 0n).toString();
  };
}
