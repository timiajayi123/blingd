const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

test('a grid of favorite buttons shares one account and one database read', async () => {
  let accountReads = 0;
  let favoriteReads = 0;
  const events = new EventTarget();
  const module = { exports: {} };
  const source = ts.transpileModule(fs.readFileSync('lib/favoritesSnapshot.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(source, {
    exports: module.exports,
    window: events,
    Event,
    Date,
    Map,
    require(name) {
      if (name === 'appwrite') return { Query: { equal: () => 'user', limit: () => 'limit', cursorAfter: () => 'cursor' } };
      if (name === '@/lib/appwriteConfig') return {
        Config: { databaseId: 'db', favoritesCollectionId: 'favorites' },
        account: { get: async () => { accountReads += 1; return { $id: 'member' }; } },
        databases: { listDocuments: async () => {
          favoriteReads += 1;
          return { documents: [{ $id: 'favorite-1', productId: 'product-1' }] };
        } },
      };
      throw new Error(`Unexpected import: ${name}`);
    },
  });
  const api = module.exports;
  const snapshots = await Promise.all(Array.from({ length: 30 }, () => api.loadFavoriteSnapshot()));
  assert.equal(accountReads, 1);
  assert.equal(favoriteReads, 1);
  assert.equal(snapshots[0].byProduct.get('product-1'), 'favorite-1');
  api.setFavoriteDocument('product-2', 'favorite-2');
  assert.equal(api.currentFavoriteSnapshot().byProduct.get('product-2'), 'favorite-2');
  await api.loadFavoriteSnapshot();
  assert.equal(favoriteReads, 1);
  api.invalidateFavoriteSnapshot();
  await api.loadFavoriteSnapshot();
  assert.equal(favoriteReads, 2);
});
