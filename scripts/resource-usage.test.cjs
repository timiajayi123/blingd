const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const { createHash } = require('node:crypto');
const isAlterego = fs.existsSync('lib/historicalSiteAnalytics.ts');
const epoch = Date.parse('2026-12-07T12:00:00.000Z');
function clock() {
  let now = epoch;
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }
  return { Clock, advance: ms => { now += ms; } };
}
function load(file, imports = {}, globals = {}) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(code, { exports, Buffer, URL, Request, Response, Headers, AbortSignal, AbortController, Date, Map, Set, console,
    process: { env: { NODE_ENV: 'production', APPWRITE_ANALYTICS_PROPERTY_ID: 'fixture-property' } }, ...globals,
    require: name => name === 'server-only' ? {} : imports[name] ?? require(name) });
  return exports;
}
// Shared data-cache fixture: persists across module reloads and supports tags.
function dataCache(Clock) {
  const entries = new Map();
  return {
    unstable_cache: (fn, keys, options) => async (...args) => {
      const key = JSON.stringify([keys, args]);
      const found = entries.get(key);
      if (found && found.expires > Clock.now()) return found.value;
      const value = await fn(...args);
      entries.set(key, { value, expires: Clock.now() + options.revalidate * 1000, tags: options.tags });
      return value;
    },
    invalidate: tag => { for (const [key, entry] of entries) if (entry.tags.includes(tag)) entries.delete(key); },
  };
}
const settle = async () => { await Promise.resolve(); await Promise.resolve(); };

test('foreground polling caps requests at one per minute and stops hidden/offline work', async () => {
  const { startForegroundPolling } = load('lib/foregroundPolling.ts');
  let now = 0, visible = true, online = true, calls = 0, tick, wake, aborted, stopped = 0;
  const stop = startForegroundPolling(async signal => { calls++; aborted = signal; }, {
    now: () => now, visible: () => visible, online: () => online,
    every: (callback, ms) => { assert.equal(ms, 60000); tick = callback; return () => stopped++; },
    onWake: callback => { wake = callback; return () => stopped++; },
  });
  await settle();
  for (let second = 15; second <= 240; second += 15) {
    now = second * 1000; tick(); wake(); wake(); await settle();
  }
  assert.equal(calls, 5, 'initial check plus four minutes; the old 15-second poll made 17');
  visible = false; now += 60000; tick(); wake(); await settle(); assert.equal(calls, 5);
  visible = true; online = false; tick(); wake(); await settle(); assert.equal(calls, 5);
  online = true; wake(); await settle(); assert.equal(calls, 6);
  stop(); assert.equal(aborted.aborted, true); assert.equal(stopped, 2);
  now += 60000; tick(); wake(); await settle(); assert.equal(calls, 6);
});

test('slow polling requests never overlap on timer, focus or reconnect', async () => {
  const { startForegroundPolling } = load('lib/foregroundPolling.ts');
  let now = 0, tick, finish, calls = 0;
  const stop = startForegroundPolling(() => { calls++; return new Promise(resolve => { finish = resolve; }); }, {
    now: () => now, visible: () => true, online: () => true,
    every: callback => { tick = callback; return () => {}; }, onWake: () => () => {},
  });
  now = 120000; tick(); tick(); assert.equal(calls, 1);
  finish(); await settle(); tick(); assert.equal(calls, 2);
  finish(); await settle(); stop();
});

test('cached lock settings still expire on time, invalidate on admin writes and remain private', async () => {
  const { Clock, advance } = clock(), cache = dataCache(Clock);
  let reads = 0;
  let row = { isLocked: true, unlockAt: new Date(epoch + 30000).toISOString(), lockPassword: 'fixture' };
  const settings = load('lib/siteLockSettings.ts', {
    'next/cache': cache, '@/lib/appwriteConfig': { Config: { databaseId: 'hub', settingsCollectionId: 'settings' } },
    '@/lib/serverAppwrite': { serverDatabase: { getDocument: async () => { reads++; return { ...row }; } } },
  }, { Date: Clock });
  const route = load('app/api/site-lock/route.ts', {
    'next/server': { NextResponse: { json: Response.json } },
    '@/lib/siteLockSettings': settings, '@/lib/maintenanceBilling': { centralSiteLockResponse: async () => null },
    '@/lib/siteLockAuth': { SITE_LOCK_COOKIE: 'fixture', isValidSiteLockToken: () => false },
  }, { Date: Clock, fetch: () => { throw Error('Duplicate billing request'); } });
  const request = { nextUrl: new URL('http://localhost/api/site-lock'), cookies: { get: () => undefined } };
  const first = await route.GET(request);
  assert.equal((await first.json()).isLocked, true);
  assert.match(first.headers.get('cache-control'), /private, no-store/);
  advance(31000);
  assert.equal((await (await route.GET(request)).json()).isLocked, false);
  assert.equal(reads, 1, 'timer expiry does not require another database read');
  row = { ...row, unlockAt: null };
  cache.invalidate(isAlterego ? 'site-lock-settings' : 'storefront-media');
  assert.equal((await (await route.GET(request)).json()).isLocked, true);
  assert.equal(reads, 2, 'admin invalidation immediately refreshes settings');
  advance(20000); await route.GET(request); assert.equal(reads, 2);
  advance(41000); await route.GET(request); assert.equal(reads, 3);
});

test('active visitor reads share a minute cache and retain the two-minute window', async () => {
  const { Clock, advance } = clock();
  const urls = [];
  const file = isAlterego ? 'lib/nativeSiteAnalytics.ts' : 'lib/appwriteAnalytics.ts';
  const api = load(file, { '@/lib/vercelAnalytics': {} }, { Date: Clock, fetch: async url => { urls.push(url); return Response.json({ metrics: [{ visitors: 3 }] }); } });
  const active = api.getNativeActiveVisitors || api.getRecentAppwriteVisitors;
  const request = new Request('https://example.com', { headers: { 'x-appwrite-key': 'fixture' } });
  assert.equal((await active(request)).activeUsers, 3);
  advance(35000); await active(request); assert.equal(urls.length, 1);
  advance(25000); await active(request); assert.equal(urls.length, 2);
  for (const url of urls) assert.equal(Date.parse(url.searchParams.get('endAt')) - Date.parse(url.searchParams.get('startAt')), 120000);
});

if (isAlterego) test('verified archive survives chart refreshes and module restarts without rereading the database', async () => {
  const { Clock, advance } = clock(), cache = dataCache(Clock);
  const rules = load('lib/analyticsHistory.ts');
  const base = { version: 1, projectId: rules.HISTORY_PROJECT, cutover: rules.HISTORY_CUTOVER, days: [], windows: {} };
  const payload_json = JSON.stringify(base);
  let reads = 0;
  const imports = { 'next/cache': cache, 'node-appwrite': {}, '@/lib/analyticsHistory': rules,
    '@/lib/vercelAnalytics': {}, '@/lib/nativeSiteAnalytics': {},
    '@/lib/serverAppwrite': { serverDatabase: { getDocument: async () => { reads++; return { project_id: rules.HISTORY_PROJECT, source: 'vercel', payload_json, checksum: createHash('sha256').update(payload_json).digest('hex') }; } } },
  };
  const first = load('lib/historicalSiteAnalytics.ts', imports, { Date: Clock });
  await first.loadAnalyticsHistory(); advance(360000); await first.loadAnalyticsHistory(); assert.equal(reads, 1);
  const restarted = load('lib/historicalSiteAnalytics.ts', imports, { Date: Clock });
  await restarted.loadAnalyticsHistory(); assert.equal(reads, 1, 'shared cache avoids the cold-module database read');
  advance(24 * 60 * 60000); await restarted.loadAnalyticsHistory(); assert.equal(reads, 2);
});

if (!isAlterego) test('public catalogue reuses raw reads across launch times and refreshes on admin invalidation', async () => {
  const { Clock, advance } = clock(), cache = dataCache(Clock);
  let reads = 0;
  const drops = load('lib/dropAvailability.ts', {}, { Date: Clock });
  const products = [{ $id: 'first', dropId: 'live', name: 'First' }, { $id: 'second', dropId: 'scheduled', name: 'Second' }];
  const launches = [{ $id: 'live', enabled: true }, { $id: 'scheduled', enabled: true, launchAt: new Date(epoch + 30000).toISOString() }];
  const server = load('lib/serverCatalog.ts', {
    'next/cache': cache, '@/lib/appwriteConfig': { Config: { endpoint: 'https://api.example', databaseId: 'hub', projectId: 'fixture', productsCollectionId: 'products', dropsCollectionId: 'drops' } },
    '@/lib/dropAvailability': drops, '@/lib/mapAppwriteProduct': { mapAppwriteProduct: product => product },
  }, { Date: Clock, fetch: async url => { reads++; return Response.json({ documents: url.pathname.includes('/products/') ? products : launches }); } });
  const api = load('lib/cachedCatalog.ts', { '@/lib/serverCatalog': server });
  assert.equal((await api.getCachedStorefrontProducts()).length, 1); assert.equal(reads, 2);
  advance(31000); assert.equal((await api.getCachedStorefrontProducts()).length, 2); assert.equal(reads, 2);
  advance(6 * 60000); await api.getCachedStorefrontProducts(); assert.equal(reads, 2);
  cache.invalidate('storefront-catalog'); await api.getCachedStorefrontProducts(); assert.equal(reads, 4);
});
