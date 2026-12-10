// Server-side browser request checks. API-key/webhook routes use their own signatures.
const PUBLIC_HOSTS = new Set(["blingd.ng","www.blingd.ng","blingd.appwrite.network"]);
export function isSafeAdminMutation(request: Request): boolean {
  if (['GET','HEAD','OPTIONS'].includes(request.method)) return true;
  if (request.headers.get('sec-fetch-site') === 'cross-site') return false;
  const origin = request.headers.get('origin');
  if (!origin) return true; // non-browser tools still require normal authentication
  try {
    const source = new URL(origin);
    const requestUrl = new URL(request.url);
    if (process.env.NODE_ENV !== 'production' && ['localhost','127.0.0.1','[::1]'].includes(requestUrl.hostname)) return source.origin === requestUrl.origin;
    const allowed = new Set(PUBLIC_HOSTS);
    if (process.env.VERCEL_URL) allowed.add(process.env.VERCEL_URL.toLowerCase());
    const target = [requestUrl.host, request.headers.get('x-forwarded-host'), request.headers.get('host')]
      .map(host => host?.split(',')[0]?.trim().toLowerCase()).find(host => host && allowed.has(host));
    return source.protocol === 'https:' && !!target && source.host.toLowerCase() === target;
  } catch { return false; }
}
