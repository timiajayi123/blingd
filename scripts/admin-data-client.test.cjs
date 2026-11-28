const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function load(file, fetch, taskEnv = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, { exports, require, fetch, URL, AbortSignal, FormData, Blob, process: { env: taskEnv } });
  return exports;
}

test('server-only project and database aliases are resolved together', () => {
  const { getServerAppwriteConfig } = load('lib/serverAppwriteConfig.ts', null, {
    APPWRITE_PROJECT: 'project', APPWRITE_DATABASE_ID: 'database', APPWRITE_API_KEY: 'private',
  });
  const config = getServerAppwriteConfig();
  assert.equal(config.projectId, 'project');
  assert.equal(config.databaseId, 'database');
  assert.equal(config.apiKey, 'private');
});

test('SDK document reads use native fetch, preserving encoded Appwrite queries and credentials', async () => {
  const { Databases, Query } = require('node-appwrite');
  let called;
  const { NativeAppwriteClient } = load('lib/nativeAppwriteClient.ts', async (url, options) => {
    called = { url, options };
    return new Response(JSON.stringify({ total: 1, documents: [{ $id: 'category' }] }), { headers: { 'content-type': 'application/json' } });
  });
  const client = new NativeAppwriteClient().setEndpoint('https://example.com/v1').setProject('project').setKey('private');
  const query = Query.equal('name', 'Accessories');
  const result = await new Databases(client).listDocuments('database', 'categories', [query]);
  assert.equal(result.documents[0].$id, 'category');
  assert.equal(called.url.searchParams.get('queries[0]'), query);
  assert.equal(called.options.headers['X-Appwrite-Key'] || called.options.headers['x-appwrite-key'], 'private');
  assert.equal(called.options.body, undefined);
});

test('document create/update/delete preserve methods, payloads and empty responses', async () => {
  const { Databases } = require('node-appwrite');
  const calls = [];
  const { NativeAppwriteClient } = load('lib/nativeAppwriteClient.ts', async (url, options) => {
    calls.push({ url, options });
    return options.method === 'DELETE' ? new Response(null, { status: 204 }) : new Response(JSON.stringify({ $id: 'item' }), { headers: { 'content-type': 'application/json' } });
  });
  const db = new Databases(new NativeAppwriteClient().setEndpoint('https://example.com/v1'));
  await db.createDocument('db', 'products', 'item', { name: 'Visor' });
  await db.updateDocument('db', 'products', 'item', { name: 'New visor' });
  await db.deleteDocument('db', 'products', 'item');
  assert.deepEqual(calls.map(call => call.options.method), ['POST', 'PATCH', 'DELETE']);
  assert.equal(JSON.parse(calls[0].options.body).data.name, 'Visor');
  assert.equal(JSON.parse(calls[1].options.body).data.name, 'New visor');
});

test('storage file downloads preserve binary content', async () => {
  const { Storage } = require('node-appwrite');
  const { NativeAppwriteClient } = load('lib/nativeAppwriteClient.ts', async () => new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'application/pdf' } }));
  const result = await new Storage(new NativeAppwriteClient().setEndpoint('https://example.com/v1')).getFileDownload('bucket', 'file');
  assert.deepEqual([...new Uint8Array(result)], [1, 2, 3]);
});

test('upstream scope rejection preserves Appwrite status and type', async () => {
  const { NativeAppwriteClient } = load('lib/nativeAppwriteClient.ts', async () => new Response(JSON.stringify({ message: 'Rejected', type: 'general_unauthorized_scope' }), { status: 401, headers: { 'content-type': 'application/json' } }));
  await assert.rejects(new NativeAppwriteClient().call('GET', new URL('https://example.com/v1/account')), error => error.code === 401 && error.type === 'general_unauthorized_scope');
});

test('multipart uploads use native form encoding without losing file bytes or permissions', async () => {
  let called;
  const { NativeAppwriteClient } = load('lib/nativeAppwriteClient.ts', async (_url, options) => {
    called = options;
    return new Response(JSON.stringify({ $id: 'file' }), { headers: { 'content-type': 'application/json' } });
  });
  const file = new Blob(['proof-content'], { type: 'application/pdf' });
  await new NativeAppwriteClient().call('POST', new URL('https://example.com/v1/storage/buckets/bucket/files'), { 'content-type': 'multipart/form-data' }, { file, fileId: 'unique()', permissions: ['read("users")'] });
  assert.equal(called.headers['content-type'], undefined);
  assert.equal(await called.body.get('file').text(), 'proof-content');
  assert.equal(called.body.get('permissions[]'), 'read("users")');
});
