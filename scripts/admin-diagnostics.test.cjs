const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function route({ authorized = true, missing = [], failure } = {}) {
  let calls = 0;
  const mocks = {
    'next/server': { NextResponse: { json: (body, options = {}) => ({ body, ...options }) } },
    'node-appwrite': { Query: { limit: () => 'limit' } },
    '@/lib/adminAuth': { isAdminRequest: () => authorized },
    '@/lib/serverAppwriteConfig': {
      getMissingServerAppwriteConfig: () => missing,
      getServerAppwriteConfig: () => ({ databaseId: 'db' }),
    },
    '@/lib/serverAppwrite': { serverDatabase: { listDocuments: async () => { calls++; if (failure) throw failure; return { documents: [] }; } } },
    '@/lib/adminAppwriteRequest': { adminAuthFailureDetails: error => ({ code: error.code, type: error.type }) },
  };
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('app/api/admin/diagnostics/route.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports, process: { env: {} }, require: name => mocks[name] });
  return { run: () => exports.GET({}), calls: () => calls };
}

test('diagnostics require admin authentication', async () => {
  const api = route({ authorized: false });
  assert.equal((await api.run()).status, 401);
  assert.equal(api.calls(), 0);
});
test('missing settings return names without attempting any upstream request', async () => {
  const api = route({ missing: ['APPWRITE_API_KEY'] });
  const response = await api.run();
  assert(response.body.message.includes('APPWRITE_API_KEY'));
  assert.equal(api.calls(), 0);
});
test('read success explicitly leaves category writes unverified', async () => {
  const response = await route().run();
  assert.equal(response.body.ok, true);
  assert(response.body.message.includes('documents.write'));
});
test('missing collection points to the collection variable', async () => {
  const response = await route({ failure: { code: 404, type: 'collection_not_found' } }).run();
  assert.equal(response.body.ok, false);
  assert(response.body.message.includes('APPWRITE_CATEGORIES_COLLECTION_ID'));
});
