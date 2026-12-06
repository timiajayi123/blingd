# BLING'D Appwrite hosting

## Social link previews

Public routes use `withSocialPreview` to keep a complete Open Graph card even when a child page overrides its URL or title. The homepage/shop/About/category cards include the existing 1200x630 BLING'D image (`/blingd-social.png`, 154,125 bytes). Product links use their own public product image for both Open Graph and Twitter cards. Metadata is rendered in HTML for crawlers; no customer, order or payment data is added to previews. Private tracking pages retain their noindex/referrer policy. Snapchat and Instagram decide whether to show a card and may cache old metadata; server verification does not imply a post or message was sent in either app.

Appwrite site `blingd-web` uses TIMZI HUB project `6abbe74100349fb57ed4` in Frankfurt and database `timzi_hub`. Its test host is https://blingd.appwrite.network. `blingd.ng` stays on Vercel until the test deployment passes verification and the DNS cutover is completed.

Use `appwrite --config-file appwrite.blingd.json ...` for this site. Never push a full HUB export or prune other projects. The checked-in config contains no variables or secrets.

After live-host verification, automatic hosting follows `main` on Appwrite. `vercel.json` disables Vercel Git deployments so future pushes do not pay for two hosting builds; the existing Vercel deployment remains as rollback. Manual Vercel deployment is still possible if rollback is required. Keep Appwrite's source branch in sync with the checked-in config.

## Data

Keep the existing `blingd_products`, `blingd_categories`, `blingd_subcategories`, and `blingd_settings` records. Shared `commerce_drops` queries and writes must be scoped to `project_id=blingd`. Settings containing lock passwords are server-readable only; public media is delivered through server loaders and `/api/site-lock` never returns the password.

`scripts/setup-blingd-appwrite.mjs` idempotently provisions private `blingd_orders`, `blingd_inventory_reservations`, `blingd_delivery`, `blingd_packaging`, `blingd_admin_push_subscriptions`, and `blingd_billing_services`. It creates no test orders or assumed delivery prices. Billing subscriptions remain managed by Overseer; no payment plans or charges are seeded.

Media uploaded on this host uses `blingd_media` with explicit public-read file permission and server-only uploads. The bucket disables image transformations, and uploads return CDN file-view URLs. All 31 existing catalogue images (8,900,767 bytes) were copied with public download byte parity. `lib/blingd-media-map.json` selects those copies on the Appwrite host. Existing product rows and ImageKit originals remain unchanged, preserving Vercel rollback. `scripts/copy-blingd-media.mjs` repeats the bounded copy safely; deployment alone does not copy arbitrary new external URLs.

## Payments

Paystack is deliberately disabled: both `BLINGD_PAYMENTS_ENABLED` and `NEXT_PUBLIC_BLINGD_PAYMENTS_ENABLED` are `false`. Server verification, webhook handling, reservation writes and public order creation reject payment requests before provider or inventory work. Trusted manual admin orders retain their existing authorization. Do not enable payments until delivery rates, server keys, callback/webhook configuration and idempotent stock recovery have been verified.

## Analytics and caching

Enable Appwrite Sites analytics and set `ANALYTICS_PROVIDER=appwrite`, `NEXT_PUBLIC_ANALYTICS_PROVIDER=appwrite`, and `APPWRITE_ANALYTICS_PROPERTY_ID` to the site's property. The Site's `analytics.read` execution scope provides the short-lived `x-appwrite-key` header to authenticated server routes. Do not expose an API key to the browser.

Native tracking replaces Vercel Analytics and database heartbeat writes. It starts collecting on the Appwrite host; Vercel history is not imported. Appwrite visitor identifiers rotate daily, so these are daily unique counts, not deduplicated people across multiple days. Filters exclude bots but native tracking can include human admin visits. Analytics ingestion and hosting use the organization's shared paid quotas; caching is not zero-cost hosting.

Summary reads share a five-minute cache; the recent visitor count has a thirty-second cache. Catalogue pages cache raw records for five minutes and invalidate after admin changes; launch times are evaluated after cache retrieval. Existing category and media caches retain their invalidation tags. Private API responses are not CDN-cacheable.

## Deployment and rollback

The prepared production build uses `APP_ENV=production` and `NEXT_PUBLIC_SITE_URL=https://blingd.ng`. A host-specific `X-Robots-Tag: noindex, nofollow` still protects `blingd.appwrite.network`; public live-domain pages can be indexed while private admin pages retain noindex. Google admin callbacks use only explicitly allowed BLING'D hosts, keeping the state cookie and session on the host where login started. Appwrite can provide Next.js an internal HTTP URL, so host and forwarded-host metadata is accepted only when it exactly matches an allowed host; HTTPS is always used. Unknown hosts, extra ports and arbitrary return URLs fall back to the trusted canonical site URL.

The real Google flow was completed with the Overseer account on the Appwrite test domain and the admin dashboard remained authenticated after reload. Current authorization is the existing approved-email list, including the store admin and Overseer. It does not yet consume central project owner/team assignments. Do not create one cross-project team granting every store administrator access to all sites.

The existing Appwrite `blingd.ng` platform remains registered. BLING'D's redundant `www.blingd.ng` platform slot was reused for the test host because the Start plan's ten platform slots are full; middleware already redirects www traffic to the registered apex.

Before DNS cutover, verify catalogue parity, representative assets, anonymous admin/order rejection, Google authorization start, native analytics access, site lock, and the disabled Paystack routes. Completing a real Google login requires the account owner's interactive sign-in. No live purchase is required while payments are disabled.

DNS is hosted at Go54 / WhoGoHost. Custom domain rules are already prepared; the live DNS remains on Vercel until the user changes it. Appwrite returned apex A `151.101.195.52`, www CNAME `appwrite.network`, and CAA issuer `certainly.com` (flags 0, tag issue). Keep existing unrelated DNS and CAA issuers. Never place a CAA and CNAME on the same owner name; use the apex CAA policy when needed. Read current Appwrite domain records before changes. Preserve Vercel and the old apex A `216.150.1.1` / www CNAME `ed75dedd33e62ad2.vercel-dns-016.com` for rollback.

The old Vercel billing-reminder cron is not copied automatically. No local infrastructure billing records were seeded, so configure a replacement schedule only if that legacy reminder feature is used; central maintenance billing is separate.
