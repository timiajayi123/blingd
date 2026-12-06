const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const { NextRequest } = require('next/server');
function load(file, mocks = {}, env = {}) {
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(source, { exports, require: name => mocks[name] ?? require(name), process: { env: { NODE_ENV: 'production', APPWRITE_API_KEY: 'server-test', ...env } }, URL, Buffer, console });
  return exports;
}
const origin = load('lib/adminAuthOrigin.ts', { '@/lib/siteConfig': { SITE_URL: 'https://blingd.ng' } });
test('OAuth stays on an explicitly allowed host and ignores hostile forwarded hosts', () => {
  for (const host of ['blingd.ng', 'blingd.appwrite.network', 'www.blingd.ng']) assert.equal(origin.adminAuthOrigin(new Request(`https://${host}/api/admin/google`)), `https://${host}`);
  for (const url of ['https://attacker.example/api/admin/google', 'https://blingd.ng.attacker.example/', 'https://blingd.ng:444/', 'http://blingd.ng/', 'http://localhost:3000/']) assert.equal(origin.adminAuthOrigin(new Request(url, { headers: { 'x-forwarded-host': 'attacker.example' } })), 'https://blingd.ng');
});
test('Appwrite internal HTTP requests recover the approved public host and force HTTPS', () => {
  assert.equal(origin.adminAuthOrigin(new Request('http://blingd.appwrite.network/api/admin/google')), 'https://blingd.appwrite.network');
  for (const name of ['host', 'x-forwarded-host']) {
    assert.equal(origin.adminAuthOrigin(new Request('http://localhost:3000/api/admin/google', { headers: { [name]: 'blingd.appwrite.network' } })), 'https://blingd.appwrite.network');
    for (const value of ['attacker.example', 'blingd.appwrite.network.attacker.example', 'blingd.appwrite.network:444', 'blingd.appwrite.network,attacker.example', 'blingd.appwrite.network/path', 'blingd.ng@attacker.example']) assert.equal(origin.adminAuthOrigin(new Request('http://localhost:3000/api/admin/google', { headers: { [name]: value } })), 'https://blingd.ng');
  }
});
function callback({ verified = true, provider = 'google', email = 'officialtimzi@gmail.com' } = {}) {
  const calls = [];
  const route = load('app/api/admin/google/callback/route.ts', {
    '@/lib/adminAuthOrigin': origin,
    '@/lib/adminAuth': { ADMIN_SESSION_COOKIE: 'storefront_admin_session', ADMIN_SESSION_SECONDS: 43200, secretsMatch: (a, b) => a === b, isAllowedAdminEmail: email => email === 'officialtimzi@gmail.com', createAdminSessionToken: () => 'signed-session-test' },
    '@/lib/adminGoogleConfig': { getAdminGoogleConfig: () => ({ projectId: 'hub-test', endpoint: 'https://example.com/v1', configured: true }) },
    '@/lib/adminAppwriteRequest': { adminAuthFailureDetails: () => ({}), adminAppwriteRequest: async (...args) => {
      calls.push(args);
      if (args[2] === '/account/sessions/token') return { secret: 'ephemeral-test' };
      if (args[4] === 'DELETE') return {};
      if (args[2] === '/account') return { email, emailVerification: verified };
      return { provider };
    } },
  });
  const request = state => new NextRequest(`https://blingd.appwrite.network/api/admin/google/callback?userId=test-user&secret=oauth-test&state=${state}`, { headers: { cookie: 'admin_google_state=matching-state' } });
  return { ...route, calls, request };
}
test('valid Google callback issues a private secure session on the same host and deletes its temporary Appwrite session', async () => {
  const route = callback();
  const response = await route.GET(route.request('matching-state'));
  assert.equal(response.headers.get('location'), 'https://blingd.appwrite.network/admin');
  const cookie = response.cookies.get('storefront_admin_session');
  assert.equal(cookie.value, 'signed-session-test');
  assert.equal(cookie.httpOnly, true);
  assert.equal(cookie.secure, true);
  assert.equal(cookie.sameSite, 'strict');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
  assert.equal(route.calls.at(-1)[4], 'DELETE');
  assert.equal(route.calls[0][3].key, 'server-test');
  assert(route.calls.slice(1).every(call => !call[3].key));
  assert(!response.headers.get('location').includes('secret'));
});
test('invalid OAuth state fails before any token exchange', async () => {
  const route = callback();
  const response = await route.GET(route.request('wrong-state'));
  assert.equal(new URL(response.headers.get('location')).searchParams.get('authError'), 'state');
  assert.equal(route.calls.length, 0);
  assert.equal(response.cookies.get('storefront_admin_session'), undefined);
});
for (const options of [{ verified: false }, { provider: 'email' }, { email: 'another-project-admin@example.com' }]) test(`callback denies ${JSON.stringify(options)} without granting an admin session`, async () => {
  const route = callback(options);
  const response = await route.GET(route.request('matching-state'));
  assert.equal(new URL(response.headers.get('location')).searchParams.get('authError'), 'denied');
  assert.equal(response.cookies.get('storefront_admin_session'), undefined);
  assert.equal(route.calls.at(-1)[4], 'DELETE');
});
