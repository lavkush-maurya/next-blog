/** Server-only configuration. Runtime values override build-time values. */
export function env(name: string): string {
  return (process.env[name] ?? import.meta.env[name] ?? '').trim();
}

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}
