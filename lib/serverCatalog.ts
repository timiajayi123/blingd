import "server-only";

import { Config } from "@/lib/appwriteConfig";
import {
  filterProductsByLiveDrops,
  type DropRecord,
} from "@/lib/dropAvailability";
import { mapAppwriteProduct } from "@/lib/mapAppwriteProduct";
import { unstable_cache } from "next/cache";

type AppwriteDocument = { $id: string; $createdAt?: string; [key: string]: unknown };

export type CatalogProductDocument = AppwriteDocument & {
  name?: string;
  Name?: string;
  category?: string;
  dropId?: string | null;
};

export type CatalogCategoryDocument = AppwriteDocument & {
  name?: string;
  description?: string;
};

export type CatalogSubcategoryDocument = AppwriteDocument & { name: string; categoryId: string };

async function listAllDocuments<T extends AppwriteDocument>(
  collectionId: string,
) {
  const documents: T[] = [];
  const limit = 100;
  const endpoint = Config.endpoint.replace(/\/$/, "");
  const apiKey = process.env.APPWRITE_API_KEY;

  for (let offset = 0; ; offset += limit) {
    const url = new URL(
      `${endpoint}/databases/${encodeURIComponent(Config.databaseId)}/collections/${encodeURIComponent(collectionId)}/documents`,
    );
    url.searchParams.set("queries[0]", JSON.stringify({ method: "limit", values: [limit] }));
    url.searchParams.set("queries[1]", JSON.stringify({ method: "offset", values: [offset] }));
    if (collectionId === "commerce_drops") url.searchParams.set("queries[2]", JSON.stringify({ method: "equal", attribute: "project_id", values: [process.env.APPWRITE_COMMERCE_PROJECT_ID || "blingd"] }));
    const response = await fetch(url, {
      headers: {
        "X-Appwrite-Project": Config.projectId,
        ...(apiKey ? { "X-Appwrite-Key": apiKey } : {}),
      },
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error(`Appwrite catalog request failed (${response.status})`);
    }
    const payload = (await response.json()) as { documents?: T[] };
    const page = payload.documents || [];
    documents.push(...page);
    if (page.length < limit) break;
  }

  return documents;
}

// Cache the raw catalogue, then evaluate launch times on every request.
const cachedCatalog = unstable_cache(listAllDocuments, ["blingd-catalog-v3"], { revalidate: 15 * 60, tags: ["storefront-catalog"] });
const readCachedCatalog = <T extends { $id: string }>(collection: string) => cachedCatalog(collection) as Promise<T[]>;

export async function getPublicCatalogProducts() {
  const [products, drops] = await Promise.all([
    readCachedCatalog<CatalogProductDocument>(Config.productsCollectionId),
    readCachedCatalog<DropRecord>(Config.dropsCollectionId),
  ]);

  return filterProductsByLiveDrops(products, drops);
}

/**
 * Server-safe catalog loader used by public pages. The browser Appwrite SDK
 * cannot be used from a Next.js server component (it eventually calls fetch
 * with an invalid callback under the Node runtime), so public rendering uses
 * the server SDK and API key instead.
 *
 * Drops are optional for the storefront. Older BLING'D projects may not have
 * the legacy drops collection, so a missing collection must not take the
 * entire shop down.
 */
export async function getServerCatalogProducts() {
  const products = await readCachedCatalog<CatalogProductDocument>(
    Config.productsCollectionId,
  );

  let visibleProducts = products;
  try {
    const drops = await readCachedCatalog<DropRecord>(
      Config.dropsCollectionId,
    );
    const projectDrops = drops.filter(
      (drop) => !drop.project_id || drop.project_id === (process.env.APPWRITE_COMMERCE_PROJECT_ID || "blingd"),
    );
    // Only apply drop gating when an active drop actually references one of
    // the legacy product drop IDs. The commerce hub contains historical drops
    // for other projects; those must not hide BLING'D's existing catalog.
    const liveDropIds = new Set(
      projectDrops
        .filter((drop) => {
          const enabled = drop.enabled !== undefined
            ? Boolean(drop.enabled)
            : String(drop.status || '').toLowerCase() === 'active';
          return enabled && (!drop.launchAt && !drop.starts_at || new Date(drop.launchAt ?? drop.starts_at as string).getTime() <= Date.now());
        })
        .flatMap((drop) => [drop.$id, drop.source_record_id].filter(Boolean) as string[]),
    );
    if (products.some((product) => liveDropIds.has(product.dropId || 'project_0'))) {
      visibleProducts = filterProductsByLiveDrops(products, projectDrops);
    }
  } catch (error) {
    console.warn("BLING'D drops unavailable; serving catalog products", error);
  }

  // Sort before SSR as well as hydration, so customers see the saved sequence
  // immediately rather than the database's creation order.
  return visibleProducts.map(mapAppwriteProduct).sort((a, b) =>
    (a.dropOrder ?? Number.MAX_SAFE_INTEGER) - (b.dropOrder ?? Number.MAX_SAFE_INTEGER)
    || a.name.localeCompare(b.name),
  );
}

export const getServerCategories = unstable_cache(
  () =>
    listAllDocuments<CatalogCategoryDocument>(Config.categoriesCollectionId),
  ["server-catalog-categories"],
  { revalidate: 15 * 60, tags: ["storefront-catalog"] },
);

export const getServerSubcategories = unstable_cache(
  () => listAllDocuments<CatalogSubcategoryDocument>("blingd_subcategories"),
  ["server-catalog-subcategories"],
  { revalidate: 15 * 60, tags: ["storefront-catalog"] },
);
