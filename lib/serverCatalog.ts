import "server-only";

import { Client, Databases, Models, Query } from "node-appwrite";
import { Config } from "@/lib/appwriteConfig";
import {
  filterProductsByLiveDrops,
  type DropRecord,
} from "@/lib/dropAvailability";
import { mapAppwriteProduct } from "@/lib/mapAppwriteProduct";
import { unstable_cache } from "next/cache";

export type CatalogProductDocument = Models.Document & {
  name?: string;
  Name?: string;
  category?: string;
  dropId?: string | null;
};

export type CatalogCategoryDocument = Models.Document & {
  name?: string;
  description?: string;
};

export type CatalogSubcategoryDocument = Models.Document & { name: string; categoryId: string };

const client = new Client()
  .setEndpoint(Config.endpoint)
  .setProject(Config.projectId)
  .setKey(process.env.APPWRITE_API_KEY || "");

const databases = new Databases(client);

async function listAllDocuments<T extends Models.Document>(
  collectionId: string,
) {
  const documents: T[] = [];
  const limit = 100;

  for (let offset = 0; ; offset += limit) {
    const response = await databases.listDocuments(
      Config.databaseId,
      collectionId,
      [Query.limit(limit), Query.offset(offset)],
    );
    documents.push(...(response.documents as unknown as T[]));
    if (response.documents.length < limit) break;
  }

  return documents;
}

export async function getPublicCatalogProducts() {
  const [products, drops] = await Promise.all([
    listAllDocuments<CatalogProductDocument>(Config.productsCollectionId),
    listAllDocuments<Models.Document & DropRecord>(Config.dropsCollectionId),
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
  const products = await listAllDocuments<CatalogProductDocument>(
    Config.productsCollectionId,
  );

  let visibleProducts = products;
  try {
    const drops = await listAllDocuments<Models.Document & DropRecord>(
      Config.dropsCollectionId,
    );
    visibleProducts = filterProductsByLiveDrops(products, drops);
  } catch (error) {
    console.warn("BLING'D drops unavailable; serving catalog products", error);
  }

  return visibleProducts.map(mapAppwriteProduct);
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
