import "server-only";

type Metric = { value?: string | null; date?: string | null; visitors?: number; pageviews?: number; events?: number };
type Metrics = { metrics: Metric[]; startAt?: string; endAt?: string };
const cache = new Map<string, { until: number; value: Promise<Metrics> }>();
const number = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;

export function normalizeMetrics(input: unknown): Metrics {
  if (!input || typeof input !== "object" || !Array.isArray((input as Metrics).metrics)) throw new Error("Appwrite returned an invalid analytics summary");
  return input as Metrics;
}
async function metrics(request: Request, range: string, options: { interval?: string; dimension?: string; recent?: boolean } = {}): Promise<Metrics> {
  const property = process.env.APPWRITE_ANALYTICS_PROPERTY_ID;
  // Appwrite issues a scoped, short-lived SSR key for each execution. The
  // incoming key is only used after the route has authenticated the admin.
  const key = request.headers.get("x-appwrite-key") || process.env.APPWRITE_ANALYTICS_API_KEY || process.env.APPWRITE_API_KEY;
  if (!property || !key) throw new Error("Appwrite analytics is not configured");
  const endpoint = (process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || "https://fra.cloud.appwrite.io/v1").replace(/\/$/, "");
  const project = process.env.APPWRITE_PROJECT_ID || process.env.NEXT_PUBLIC_APPWRITE_PROJECT || "6abbe74100349fb57ed4";
  const id = [property, range === "ytd" ? new Date().getUTCFullYear() : range, options.interval || "", options.dimension || "", options.recent || ""].join(":");
  const found = cache.get(id);
  if (found && found.until > Date.now()) return found.value;
  const value = (async () => {
    const url = new URL(`${endpoint}/analytics/properties/${encodeURIComponent(property)}/metrics`);
    url.searchParams.set("dateRange", options.recent ? "24h" : range === "ytd" ? "365d" : range);
    if (range === "ytd" && !options.recent) {
      url.searchParams.set("startAt", new Date(Date.UTC(new Date().getUTCFullYear(), 0, 1)).toISOString());
      url.searchParams.set("endAt", new Date().toISOString());
    }
    if (options.recent) {
      const end = Math.floor(Date.now() / 60000) * 60000;
      url.searchParams.set("startAt", new Date(end - 120000).toISOString());
      url.searchParams.set("endAt", new Date(end).toISOString());
    }
    url.searchParams.append("queries[]", JSON.stringify({ method: "equal", attribute: "trafficType", values: ["human"] }));
    if (options.interval) url.searchParams.set("interval", options.interval);
    if (options.dimension) { url.searchParams.append("dimensions[]", options.dimension); url.searchParams.set("limit", "10"); }
    const response = await fetch(url, { headers: { "X-Appwrite-Project": project, "X-Appwrite-Key": key }, cache: "no-store", signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error(`Appwrite analytics is unavailable (${response.status})`);
    return normalizeMetrics(await response.json());
  })();
  if (cache.size >= 20) cache.delete(cache.keys().next().value!);
  cache.set(id, { until: Date.now() + (options.recent ? 60000 : 300000), value });
  try { return await value; } catch (error) { cache.delete(id); throw error; }
}
export async function getAppwriteAnalyticsDashboard(request: Request, range: string) {
  const [totals, trend, pages, devices, referrers, countries] = await Promise.all([
    metrics(request, range), metrics(request, range, { interval: range === "24h" ? "1h" : range === "ytd" ? "1w" : "1d" }),
    ...["page", "device", "referrerSource", "country"].map(dimension => metrics(request, range, { dimension })),
  ]);
  const total = totals.metrics[0] || {};
  const breakdown = (data: Metrics) => data.metrics.map(row => ({ name: row.value || "Unknown", value: number(row.visitors) }));
  return { source: "appwrite", stats: { totalViews: number(total.pageviews), uniqueVisitors: number(total.visitors), totalEvents: number(total.events) },
    charts: { viewsChartData: trend.metrics.map(row => ({ name: row.date ? new Date(row.date).toLocaleString("en-NG", { timeZone: "Africa/Lagos", ...(range === "24h" ? { hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short" }) }) : "", views: number(row.pageviews) })),
      topPages: breakdown(pages), deviceData: breakdown(devices), referrerData: breakdown(referrers), locationData: breakdown(countries) } };
}
export async function getRecentAppwriteVisitors(request: Request) {
  const result = await metrics(request, "24h", { recent: true });
  return { activeUsers: number(result.metrics[0]?.visitors), source: "appwrite", windowMinutes: 2 };
}
