# Runtime integrations

The Astro Vercel adapter serves non-prerendered API routes as server functions. Configure secrets in Vercel environment settings using [.env.example](.env.example); locally use an ignored `.env`. Never prefix secrets with `PUBLIC_`. Runtime variables take precedence over build-time values.

## Spotify: retained as a draft

The widget is disabled in [feature configuration](src/config/features.ts). Its code, API and [connection utility](scripts/connect-spotify.mjs) remain for later work. Enabling requires valid Spotify credentials and eligible account/app access. The widget displays playback status; it does not stream music.

`GET /api/spotify` returns playback metadata. Idle/paused playback reports `isPlaying: false`; missing configuration or upstream failures return 503 without leaking credentials.

## Page views

[The Prisma schema](prisma/schema.prisma) preserves the existing MySQL table. Prisma 6 generates its client during install/build with local and Vercel-compatible engines. No database migration or reset is performed. Set `DATABASE_URL` to enable counters; missing configuration reports unavailable, not fabricated values.

- `GET /api/views` reads aggregate views.
- `GET /api/views/:slug` reads a page count.
- `POST /api/views/:slug` atomically creates or increments a count.

These count requests, not unique visitors. Public writes retain the previous behavior; deployment-level rate limiting is advisable. Database clients initialize lazily and are reused within each server process.

## GitHub and contact

`GET /api/github?repo=owner/name` fetches repository statistics with a server token. Missing credentials degrade gracefully. The contact form retains its Formspree action; deployment does not send a test enquiry.

API responses disable caching and do not expose credentials. Missing optional integrations do not prevent static pages from building.
