'use client';

import { Query } from 'appwrite';
import { account, databases, Config } from '@/lib/appwriteConfig';

type FavoriteSnapshot = { userId: string | null; byProduct: Map<string, string> };

const CHANGE_EVENT = 'timzi:favorites-changed';
const FRESH_FOR_MS = 60_000;
let snapshot: FavoriteSnapshot | null = null;
let loadedAt = 0;
let pending: Promise<FavoriteSnapshot> | null = null;

export function onFavoritesChanged(callback: () => void) {
  window.addEventListener(CHANGE_EVENT, callback);
  return () => window.removeEventListener(CHANGE_EVENT, callback);
}

export function currentFavoriteSnapshot() {
  return snapshot;
}

export function invalidateFavoriteSnapshot() {
  snapshot = null;
  loadedAt = 0;
}

export function setFavoriteDocument(productId: string, documentId: string | null) {
  if (!snapshot) return;
  if (documentId) snapshot.byProduct.set(productId, documentId);
  else snapshot.byProduct.delete(productId);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export async function loadFavoriteSnapshot(): Promise<FavoriteSnapshot> {
  if (snapshot && Date.now() - loadedAt < FRESH_FOR_MS) return snapshot;
  if (pending) return pending;
  pending = (async () => {
    const user = await account.get().catch(() => null);
    const byProduct = new Map<string, string>();
    if (user) {
      let cursor: string | undefined;
      for (;;) {
        const page = await databases.listDocuments(
          Config.databaseId,
          Config.favoritesCollectionId,
          [Query.equal('userId', user.$id), Query.limit(100), ...(cursor ? [Query.cursorAfter(cursor)] : [])],
        );
        for (const document of page.documents) {
          if (typeof document.productId === 'string') byProduct.set(document.productId, document.$id);
        }
        if (page.documents.length < 100) break;
        cursor = page.documents.at(-1)?.$id;
        if (!cursor) break;
      }
    }
    snapshot = { userId: user?.$id ?? null, byProduct };
    loadedAt = Date.now();
    window.dispatchEvent(new Event(CHANGE_EVENT));
    return snapshot;
  })().finally(() => { pending = null; });
  return pending;
}
