const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function load(fetch) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/adminAppwriteRequest.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, { exports, fetch, AbortSignal });
  return exports;
}

test('exchange sends key and token only to the session endpoint; user requests send session only', async () => {
  const calls = [];
  const api = load(async (url, options) => {
    calls.push({ url, options });
    return { ok: true, status: 201, json: async () => ({ secret: 'session-test' }) };
  });
  const session = await api.adminAppwriteRequest('https://example.com/v1', 'project', '/account/sessions/token', { key: 'key-test' }, 'POST', { userId: 'user', secret: 'oauth-test' });
  await api.adminAppwriteRequest('https://example.com/v1', 'project', '/account', { session: session.secret });
  assert.equal(calls[0].options.headers['X-Appwrite-Key'], 'key-test');
  assert.equal(JSON.parse(calls[0].options.body).secret, 'oauth-test');
  assert.equal(calls[1].options.headers['X-Appwrite-Key'], undefined);
  assert.equal(calls[1].options.headers['X-Appwrite-Session'], 'session-test');
  assert.equal(calls[0].options.redirect, 'error');
});

test('Appwrite HTTP failure preserves status and type without storing its response message', async () => {
  const api = load(async () => ({ ok: false, status: 401, json: async () => ({ type: 'general_unauthorized_scope', message: 'sensitive-message' }) }));
  await assert.rejects(api.adminAppwriteRequest('https://example.com/v1', 'project', '/account', { session: 'test' }), error => {
    assert.equal(error.code, 401);
    assert.equal(error.type, 'general_unauthorized_scope');
    assert(!JSON.stringify(error).includes('sensitive-message'));
    return true;
  });
});

test('transport diagnostics report cause code but omit messages and credentials', () => {
  const api = load();
  const details = api.adminAuthFailureDetails({ name: 'TypeError', message: 'private-key', cause: { code: 'ENOTFOUND', message: 'private-token' } });
  assert.equal(details.causeCode, 'ENOTFOUND');
  assert(!JSON.stringify(details).includes('private'));
});
