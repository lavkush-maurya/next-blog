# Free view counter setup

The counter supports an Upstash Redis **Free** database through server-only REST calls. The existing MySQL/Prisma adapter remains available when Redis credentials are absent. No paid plan is required; stay on Free and do not enable automatic upgrades. Free-tier quotas and provider availability still apply: https://upstash.com/pricing/redis.

1. Create a Free Redis database in https://console.upstash.com/.
2. Copy its REST URL and **read/write** REST token into `.env.local` as `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`. Do not commit credentials or prefix them with `PUBLIC_`.
3. Set `VIEWS_REDIS_KEY=portfolio:views:development` locally. Restart the dev server.
4. Add the two credentials to the Vercel project's Production environment, with `VIEWS_REDIS_KEY=portfolio:views:production`, and redeploy. Use a separate key/database for Preview.
5. Open a published article. Its first visit in that tab should display an increased count. Reload: the count should stay the same. A new tab session can count again. GET `/api/views/<slug>` reads without incrementing; GET `/api/views` returns the total.

Run `npm run check:views` for mocked adapter tests and `npm run build` for integration/type checks. These tests do not prove a real database is connected: verify the live endpoint after deployment. A missing credential, read-only token, exhausted quota, or provider failure returns HTTP 503 and “Views unavailable”; the UI never invents a count.

Counts are approximate article visits, not unique people or a full analytics service. No IP address or user identifier is stored. Session storage suppresses repeat increments per tab where available, but it is not bot protection. The API rejects unknown/draft slugs and cross-site browser writes; determined clients can still inflate counts or consume quota. The Free plan protects against paid overages but can stop serving requests at its limits.

Switching from MySQL to Redis does not migrate old counts automatically. Existing MySQL data is untouched. Export/import any existing totals before switching providers if continuity is needed.
