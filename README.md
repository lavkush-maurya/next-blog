# Astro portfolio

Canonical domain: https://www.lavkushmaurya.in.

The repository root is now the Astro app. MDX remains the content source; Next.js is retired.

## Development

Use Node 22.12+ within Node 22. Run `npm ci`, then `npm run dev` and open http://127.0.0.1:4321.

Validate with `npm run build` and `npm run check:routes`. The route audit checks internal links, assets, canonical URLs and draft exclusions.

## Editing

- [Blog](data/blog), [snippets](data/snippets), [authors and résumé](data/authors), [contact](data/pages)
- [Shared layouts](src/layouts), [portfolio snapshots](src/legacy), [assets](public/assets)

Navigation uses ordinary document loads, not a client-side router. Shared layouts initialize navigation, audio and the desktop Batman scrollbar on each page.

## Deployment

Vercel builds the repository root using the Astro preset and Node 22. Static content is prerendered; the Vercel adapter bundles API routes as server functions. Use local development or a Vercel preview deployment to test APIs; `astro preview` cannot emulate Vercel functions.

See [runtime integrations](README-integrations.md) and [.env.example](.env.example). Never commit credentials.

## Recovery

Commit `58707dc` preserves the complete Next.js app and pre-promotion Astro migration. Retired files also remain locally in ignored `.migration-retired/`, excluded from deployments. The separate original HTML portfolio project is preserved.
