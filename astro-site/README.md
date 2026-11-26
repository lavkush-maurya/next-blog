# Astro portfolio migration

Canonical domain: **https://www.lavkushmaurya.in**.

This app runs alongside the original Next.js app. The Next.js installation and the source portfolio are preserved. There is no CMS migration: existing MDX remains the source of truth.

## Local development

From the repository root:

```sh
npm --prefix astro-site install
npm --prefix astro-site run dev
```

Open http://127.0.0.1:4321. The original Next.js app can still run on port 3000.

```sh
npm --prefix astro-site run build
npm --prefix astro-site run preview
```

The build runs Astro type checks first. The Node adapter serves the few dynamic API endpoints; content pages are prerendered.

`npm --prefix astro-site run check:routes` audits the production output for missing internal links/assets, the canonical domain, and accidental draft publication. The migration build currently generates 108 HTML pages; the audit checks 2,873 references. Browser checks covered mobile navigation, blog search, exact code-copy output, and image enlargement. Live third-party credentials and database persistence have not been verified.

## Editing

- Blog posts: [../data/blog](../data/blog)
- Snippets: [../data/snippets](../data/snippets)
- About and résumé: [../data/authors](../data/authors)
- Contact: [../data/pages](../data/pages)
- Portfolio HTML snapshots: [src/legacy](src/legacy)
- Portfolio styles, scripts, fonts, images: [public/assets](public/assets)
- Shared blog shell: [src/layouts/BaseLayout.astro](src/layouts/BaseLayout.astro)

Existing MDX embedded imports resolve to Astro equivalents. The portfolio uses a shared Astro layout around preserved HTML snapshots for initial visual parity. Further component extraction can happen without redesigning it. Original portfolio scripts run only on portfolio pages; no SPA router is enabled, so document-level initialization happens once per navigation.

The contact form retains its existing Formspree action; no test enquiry was submitted. About/résumé text is preserved as authored and may describe older jobs or locations than the new portfolio homepage.

## Integrations

See [README-integrations.md](README-integrations.md) and [.env.example](.env.example). Set secrets in this app's ignored `.env` or the deployment environment. Do not put secrets in `PUBLIC_` variables.

Spotify, GitHub, and MySQL view counters retain their API paths. Missing credentials degrade gracefully. The database adapter currently uses the original repository's generated Prisma client; it does not migrate data or create a new database. Configure a database before expecting live counts.

## Before replacing Next.js

1. Verify the design on desktop and mobile and review the content routes.
2. Configure server credentials and verify real Spotify/GitHub/database calls.
3. Choose a production hosting adapter. The current Node adapter is a local/server baseline, not a Cloudflare deployment.
4. Preserve MDX, public assets, and the Prisma schema/client when moving this app to the root; adjust collection paths from `../data` to `./data`.
5. Configure the old `.com` domain to redirect to `.in` at the host/domain provider. The app's canonical URLs do not create domain redirects themselves.
6. Only retire the Next.js files after parity and deployment checks. Nothing has been deployed by this migration.
