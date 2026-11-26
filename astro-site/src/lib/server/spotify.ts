import { env, json } from './env';

export async function nowPlaying(): Promise<Response> {
  const id = env('SPOTIFY_CLIENT_ID');
  const secret = env('SPOTIFY_CLIENT_SECRET');
  const refresh = env('SPOTIFY_REFRESH_TOKEN');
  if (!id || !secret || !refresh) return json({ isPlaying: false }, 503);
  try {
    const tokenResponse = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refresh }),
      signal: AbortSignal.timeout(8000),
    });
    if (!tokenResponse.ok) return json({ isPlaying: false }, 503);
    const token = await tokenResponse.json();
    if (!token.access_token) return json({ isPlaying: false }, 503);
    const response = await fetch('https://api.spotify.com/v1/me/player/currently-playing?additional_types=track,episode', {
      headers: { Authorization: `Bearer ${token.access_token}` },
      signal: AbortSignal.timeout(8000),
    });
    // A 204 cannot carry JSON; normalize idle playback to a usable offline body.
    if (response.status === 204) return json({ isPlaying: false });
    if (!response.ok) return json({ isPlaying: false }, 503);
    const data = await response.json();
    if (!data?.item) return json({ isPlaying: false });
    const item = data.item;
    if (data.currently_playing_type === 'episode') {
      return json({ isPlaying: Boolean(data.is_playing), title: item.name, songUrl: item.external_urls?.spotify });
    }
    return json({
      isPlaying: Boolean(data.is_playing), title: item.name,
      artist: item.artists?.map((artist: { name: string }) => artist.name).join(', ') ?? '',
      album: item.album?.name, albumImageUrl: item.album?.images?.[0]?.url,
      songUrl: item.external_urls?.spotify,
    });
  } catch {
    return json({ isPlaying: false }, 503);
  }
}
