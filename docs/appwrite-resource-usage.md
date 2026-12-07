# Appwrite resource reductions — 7 December 2026

- Storefront lock polling changes from every 15 seconds to every visible, online minute: 75% fewer scheduled requests during continuous use. Initial load and countdown expiry can perform additional checks. Slow requests cannot overlap and unmount aborts requests. Admin pages retain their lock bypass.
- Public lock settings share a 60-second data cache instead of 15 seconds. Admin writes invalidate the existing `storefront-media` tag. Passcode authorization and unlock expiry still run per request; personal lock responses remain private and uncached.
- Lock status uses the existing cached central billing check once; the second uncached billing fetch is removed. Production can no longer bypass the configured lock because Appwrite's internal proxy URL uses localhost. The existing `isLocked=true` setting is respected; no settings/passwords were changed.
- Raw catalogue data is shared for 15 minutes across public consumers, with immediate `storefront-catalog` invalidation by admin mutations. The duplicate processed-result cache is removed, so launch times are evaluated against the current clock using cached raw data.
- Admin analytics refreshes pause while hidden/offline, deduplicate slow polling and abort on unmount/range changes. Summaries refresh every five visible minutes and active visitors every minute. Active visitor backend reads now share a minute cache/window instead of 30 seconds.
- Product-card thumbnails request quality 80 instead of 100. Three actual BLINGD catalogue images resized to 640px WebP measured 180,130 bytes at quality 100 and 89,000 bytes at quality 80 (51% smaller). This is a thumbnail sample, not a prediction of total bandwidth savings. Originals/full previews are unchanged; AVIF and WebP negotiation remain enabled.
- Build parallelism is limited to one worker with Next's webpack memory optimization, matching the existing 2 GB builder. No larger compute allocation or paid upgrade was added.

`scripts/resource-usage.test.cjs` verifies polling counts, hidden/offline behavior, slow-request deduplication, settings invalidation, scheduled unlocks, minute visitor caching and launch transitions without another database read.

Limits: active traffic, cache misses, image transformations and SSR still consume resources. Data caches are not guaranteed to be shared by every runtime replica. Checkout stock/payment checks and admin authorization are not cached. Paystack remains disabled until its separate activation/testing work is completed.

Validation: 42 focused regression tests and standalone TypeScript pass. Production build is checked before release.
