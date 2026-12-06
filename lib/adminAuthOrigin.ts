import { SITE_URL } from "@/lib/siteConfig";

// OAuth must return to the host that set its state cookie, even while the
// canonical storefront URL is being switched from the test host to production.
// Only explicitly registered BLING'D hosts are accepted; never trust a supplied
// return URL or forwarded-host header as an OAuth destination.
export function adminAuthOrigin(request: Request) {
  const url = new URL(request.url);
  if (url.protocol === "https:" && ["blingd.ng", "www.blingd.ng", "blingd.appwrite.network"].includes(url.hostname) && !url.port) return url.origin;
  if (process.env.NODE_ENV !== "production" && url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) return url.origin;
  return SITE_URL;
}
