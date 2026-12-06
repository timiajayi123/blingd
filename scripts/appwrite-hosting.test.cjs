const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function load(file, env, fetch, mocks = {}) {
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(source, { exports, require: name => name === 'server-only' ? {} : name === './blingd-media-map.json' ? { default: require('../lib/blingd-media-map.json') } : mocks[name] ?? require(name), process: { env }, fetch, URL, Response, AbortSignal, Date, Map });
  return exports;
}
test('payments require explicit server opt-in and return a non-cacheable 503', async () => {
  for (const flag of [undefined, 'false', '1']) {
    const api = load('lib/paymentAvailability.ts', { BLINGD_PAYMENTS_ENABLED: flag });
    assert.equal(api.paymentsEnabled(), false);
    const response = api.paymentsUnavailable();
    assert.equal(response.status, 503);
    assert.equal((await response.json()).code, 'PAYMENTS_DISABLED');
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }
  assert.equal(load('lib/paymentAvailability.ts', { BLINGD_PAYMENTS_ENABLED: 'true' }).paymentsEnabled(), true);
});
test('native metrics distinguish pageviews from visitor breakdowns and share cached reads', async () => {
  const calls = [];
  const api = load('lib/appwriteAnalytics.ts', { APPWRITE_ANALYTICS_PROPERTY_ID: 'blingd-property' }, async (url, options) => {
    calls.push({ url, options });
    const dimension = url.searchParams.get('dimensions[]');
    return new Response(JSON.stringify({ metrics: dimension ? [{ value: '/store', visitors: 3 }] : [{ date: '2026-12-06T00:00:00Z', pageviews: 12, visitors: 3, events: 14 }] }));
  });
  const request = new Request('https://example.com/api/analytics/stats', { headers: { 'x-appwrite-key': 'scoped-ephemeral' } });
  const [first, second] = await Promise.all([api.getAppwriteAnalyticsDashboard(request, '24h'), api.getAppwriteAnalyticsDashboard(request, '24h')]);
  assert.equal(calls.length, 6);
  assert.equal(first.stats.totalViews, 12);
  assert.equal(first.charts.topPages[0].value, 3);
  assert.equal(second.stats.uniqueVisitors, 3);
  for (const { url, options } of calls) {
    assert.equal(options.headers['X-Appwrite-Key'], 'scoped-ephemeral');
    assert.equal(JSON.parse(url.searchParams.get('queries[]')).values[0], 'human');
    assert(!url.searchParams.has('interval') || !url.searchParams.has('dimensions[]'));
  }
});
test('analytics failures are retried rather than cached as zero visitors', async () => {
  let requests = 0;
  const api = load('lib/appwriteAnalytics.ts', { APPWRITE_ANALYTICS_PROPERTY_ID: 'property', APPWRITE_API_KEY: 'server' }, async () => {
    requests++;
    return requests === 1 ? new Response('{}', { status: 403 }) : new Response('{"metrics":[{"visitors":2}]}');
  });
  await assert.rejects(api.getRecentAppwriteVisitors(new Request('https://example.com')), /403/);
  assert.equal((await api.getRecentAppwriteVisitors(new Request('https://example.com'))).activeUsers, 2);
  assert.equal(requests, 2);
});
test('public catalogue media uses direct delivery while private legacy files keep the proxy', () => {
  const api = load('lib/getImageUrl.ts', { NEXT_PUBLIC_MEDIA_PROVIDER: 'appwrite' });
  const publicUrl = 'https://fra.cloud.appwrite.io/v1/storage/buckets/blingd_media/files/image/view?project=hub';
  assert.equal(api.getImageUrl(publicUrl), publicUrl);
  assert.equal(api.getImageUrl('https://fra.cloud.appwrite.io/v1/storage/buckets/private/files/secret/view'), '/api/image/secret');
  assert.equal(api.getImageUrl('legacy-file'), '/api/image/legacy-file');
  const [source, copy] = Object.entries(require('../lib/blingd-media-map.json'))[0];
  assert.equal(api.getImageUrl(source), copy);
  assert.equal(load('lib/getImageUrl.ts', {}).getImageUrl(source), source);
});
test('Appwrite tracking never forwards custom events or customer metadata to Vercel', async () => {
  let tracked = false;
  const api = load('lib/analytics.ts', { NEXT_PUBLIC_ANALYTICS_PROVIDER: 'appwrite' }, undefined, { '@vercel/analytics': { track() { tracked = true; } } });
  await api.trackEvent('purchase', { customer: 'private' });
  assert.equal(tracked, false);
});
