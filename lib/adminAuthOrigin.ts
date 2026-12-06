import { SITE_URL } from "@/lib/siteConfig";

// OAuth must return to the host that set its state cookie, even while the
// canonical storefront URL is being switched from the test host to production.
// Appwrite's SSR proxy can give Next.js an internal HTTP request URL. Accept
// host metadata only on an exact allowlist, then always upgrade it to HTTPS.
// Never use arbitrary forwarded hosts, ports or return URLs as destinations.
export function adminAuthOrigin(request: Request) {
  const url = new URL(request.url);
  const allowedHosts = ["blingd.ng", "www.blingd.ng", "blingd.appwrite.network"];
  for (const host of [url.host, request.headers.get("x-forwarded-host"), request.headers.get("host")]) {
    if (host && allowedHosts.includes(host.toLowerCase())) return `https://${host.toLowerCase()}`;
  }
  if (process.env.NODE_ENV !== "production" && url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) return url.origin;
  return SITE_URL;
}
