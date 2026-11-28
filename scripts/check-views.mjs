import assert from 'node:assert/strict';
import { createRedisViews } from '../src/lib/server/redis-views.mjs';

const values = new Map();
const commands = [];
const counter = createRedisViews({ url: 'https://example.upstash.io', token: 'test-token', fetcher: async (url, options) => {
  assert.equal(url, 'https://example.upstash.io/');
  assert.equal(options.headers.Authorization, 'Bearer test-token');
  assert.equal(options.redirect, 'error');
  const [command, key, slug, amount] = JSON.parse(options.body);
  assert.equal(key, 'portfolio:views:v1');
  commands.push(command);
  let result;
  if (command === 'HINCRBY') { values.set(slug, (values.get(slug) || 0) + amount); result = values.get(slug); }
  if (command === 'HGET') result = values.get(slug) ?? null;
  if (command === 'HVALS') result = [...values.values()].map(String);
  return Response.json({ result });
} });
assert.equal(await counter('article'), '0');
assert.equal(await counter('article', true), '1');
assert.equal(await counter('article', true), '2');
assert.equal(await counter('article'), '2');
assert.equal(await counter('another', true), '1');
assert.equal(await counter(), '3');
assert.equal(commands.length, 6, 'One command per request');
for (const result of [-1, 'NaN', {}, Number.MAX_SAFE_INTEGER + 1]) {
  const invalid = createRedisViews({ url: 'https://example.upstash.io', token: 'test', fetcher: async () => Response.json({ result }) });
  await assert.rejects(() => invalid('article'));
}
let attempts = 0;
const unavailable = createRedisViews({ url: 'https://example.upstash.io', token: 'test', fetcher: async () => { attempts++; return new Response('', { status: 503 }); } });
await assert.rejects(() => unavailable('article', true));
assert.equal(attempts, 1, 'Do not retry uncertain writes');
assert.throws(() => createRedisViews({ url: 'http://example.com', token: 'test' }));
console.log('View counter tests passed: reads, atomic increments, totals, invalid responses, errors and no write retries. Mock storage only; live credentials still require verification.');
