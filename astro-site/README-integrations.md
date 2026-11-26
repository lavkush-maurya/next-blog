# Runtime integrations

These integrations require the Node standalone adapter (`@astrojs/node`, mode `standalone`) with Astro's static default. Each API module exports `prerender = false`. Serve the built application with `node dist/server/entry.mjs`; a static file host alone cannot serve these routes.

Set server environment variables using [.env.example](./.env.example) as a reference. Runtime `process.env` takes precedence over `import.meta.env`, including explicitly blank runtime values. Never prefix credentials with `PUBLIC_`. No component imports server configuration and no live API or database request runs while rendering a static page.

## Dependencies and database compatibility

No package files were changed. Astro and `@astrojs/node` are required, along with Node 22.12+ (or the installed Astro version's stricter runtime requirement). Native fetch replaces Octokit and isomorphic-unfetch; the components require neither React nor SWR.

Views reuse the root installation of `@prisma/client` (currently 4.16.x), generated from [the existing MySQL schema](../prisma/schema.prisma). Keep the root `node_modules/@prisma/client`, generated `node_modules/.prisma/client`, and its platform-compatible query engine available above the Astro deployment. Generate the client with the matching root Prisma CLI against the existing schema before deploying; do not migrate or reset the database. A deployment containing only `astro-site/dist` needs the same generated client installed in its Node resolution path. There is no new database or local counter fallback. The Prisma client is loaded lazily and reused per process; `DATABASE_URL` is explicitly passed to its existing `db` datasource.

## Routes and response contracts

- `GET /api/spotify`: `{ isPlaying, title?, artist?, album?, albumImageUrl?, songUrl? }`. Episodes keep the smaller `{ isPlaying, title, songUrl }` shape. Idle playback returns HTTP 200 `{ "isPlaying": false }`, normalizing Spotify's bodyless 204. Paused playback reports `isPlaying: false`. Missing configuration, token failure, upstream failure, timeout, or malformed JSON returns 503 with `{ "isPlaying": false }`.
- `GET /api/github?repo=name` or `?repo=owner/name`: `{ message: "ok", repository }`, preserving the repository fields and flattened language/topic arrays. Bare names default to the existing owner, optionally overridden by `GITHUB_OWNER`. Missing/invalid queries return 400 `{ message }`; missing credentials and transport failures return 503; GraphQL errors return 500. Error bodies do not expose tokens or upstream details.
- `GET /api/views`: `{ total: string }`, including `"0"` for an empty table.
- `GET /api/views/:slug`: `{ total: string }` for a stored row, or `{ total: 0 }` for a missing row, matching Next.
- `POST /api/views/:slug`: atomically creates a row with the schema's default count of one or increments an existing row, returning `{ total: string }`. Slugs must fit the existing 128-character column. Database failures or missing configuration return 503 `{ message }`, never a fabricated count.

All API responses disable caching. Unsupported methods use Astro's default handling. View writes remain public, matching the existing API; they count requests, not unique visitors. Apply deployment-level rate limiting if needed.

## Components

- `SpotifyNowPlaying.astro`: fetches on connection, polls every 30 seconds, backs off to 60 seconds on failure, pauses while hidden, and refreshes on visibility/network changes. Requests time out and disconnecting clears polling. Idle, paused, offline, and disabled states show “Not Playing – Spotify”.
- `ViewCounter.astro`: pass `slug` for an article. The default performs one POST per mounted component and displays the returned count. Use `increment={false}` for read-only cards, or omit `slug` for the aggregate. Failed writes are never automatically retried. Unavailable data displays “Views unavailable”; BigInt formatting preserves database precision.
- `GithubRepo.astro`: accepts the existing repository object as `repo`, or a repository name string to fetch current statistics in the browser. Empty language lists are supported. Disabled requests show “GitHub statistics unavailable”. Links accept only HTTP(S), and API text is inserted as text rather than HTML.

Custom elements initialize on ordinary loads and Astro client navigation without adding duplicate global polling handlers. Static HTML includes readable fallback text when JavaScript is disabled.
