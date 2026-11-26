import { createServer } from 'node:http';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile, writeFile, chmod } from 'node:fs/promises';
import { parseEnv } from 'node:util';

// Local-only setup utility; never deployed with the website.
const envPath = new URL('../.env', import.meta.url);
const settings = parseEnv(await readFile(envPath, 'utf8'));
if (!settings.SPOTIFY_CLIENT_ID || !settings.SPOTIFY_CLIENT_SECRET) {
  throw new Error('Set the Spotify client ID and secret in the local .env first.');
}
const origin = 'http://127.0.0.1:8888';
const redirect = `${origin}/callback`;
const startPath = `/connect/${randomBytes(24).toString('hex')}`;
let state = '';
let busy = false;
const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  if (req.headers.host !== '127.0.0.1:8888' || req.method !== 'GET') {
    res.writeHead(403); res.end('Not allowed.'); return;
  }
  const url = new URL(req.url, origin);
  if (url.pathname === startPath && !busy) {
    state = randomBytes(32).toString('hex');
    const authorize = new URL('https://accounts.spotify.com/authorize');
    authorize.search = new URLSearchParams({
      client_id: settings.SPOTIFY_CLIENT_ID,
      response_type: 'code', redirect_uri: redirect,
      scope: 'user-read-currently-playing', state, show_dialog: 'true',
    }).toString();
    res.writeHead(302, { Location: authorize.href }); res.end(); return;
  }
  const received = url.searchParams.get('state') || '';
  if (url.pathname !== '/callback' || !state || received.length !== state.length ||
      !timingSafeEqual(Buffer.from(received), Buffer.from(state)) || busy) {
    res.writeHead(400); res.end('Invalid or expired request. Reopen the local connect link.'); return;
  }
  state = '';
  if (url.searchParams.has('error') || !url.searchParams.get('code')) {
    res.writeHead(400); res.end('Spotify authorization was not granted. Reopen the connect link to retry.'); return;
  }
  busy = true;
  try {
    const response = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${settings.SPOTIFY_CLIENT_ID}:${settings.SPOTIFY_CLIENT_SECRET}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ grant_type: 'authorization_code', code: url.searchParams.get('code'), redirect_uri: redirect }),
      signal: AbortSignal.timeout(15000),
    });
    const result = await response.json();
    if (!response.ok || typeof result.refresh_token !== 'string' || /[\r\n]/.test(result.refresh_token)) {
      throw new Error('Spotify did not issue a refresh token. Check the app credentials and retry.');
    }
    // Preserve any unrelated environment changes made while consent was pending.
    const existing = await readFile(envPath, 'utf8');
    const line = `SPOTIFY_REFRESH_TOKEN=${JSON.stringify(result.refresh_token)}`;
    const updated = /^SPOTIFY_REFRESH_TOKEN=.*$/m.test(existing)
      ? existing.replace(/^SPOTIFY_REFRESH_TOKEN=.*$/m, () => line)
      : `${existing.trimEnd()}\n${line}\n`;
    await writeFile(envPath, updated, { mode: 0o600 });
    await chmod(envPath, 0o600);
    res.end('Spotify connected. The new token was saved privately. Return to Codex to restart and verify your website. You may close this tab.');
    console.log('Spotify authorization succeeded; local .env updated. No credentials printed.');
    clearTimeout(expiry);
    server.close();
  } catch {
    busy = false;
    res.writeHead(502); res.end('Connection failed. Check the app credentials and reopen the local connect link to retry.');
    console.error('Spotify authorization failed. No credentials were logged.');
  }
});
server.on('error', () => { console.error('Cannot start local helper. Check whether port 8888 is already in use.'); process.exit(1); });
const expiry = setTimeout(() => {
  console.log('Authorization helper expired. Run it again to reconnect.');
  server.close();
}, 15 * 60 * 1000);
server.listen(8888, '127.0.0.1', () => {
  console.log(`Register this redirect URI in your Spotify app: ${redirect}`);
  console.log(`Open in Chrome: ${origin}${startPath}`);
  console.log('This local helper expires after 15 minutes.');
});
