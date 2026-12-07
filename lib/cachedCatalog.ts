import "server-only";

import {
  getServerCatalogProducts,
  getServerCategories,
} from "@/lib/serverCatalog";

// serverCatalog owns the shared raw-data cache. Do not cache the evaluated
// result again: scheduled launches must be evaluated against the current clock.
export const getCachedStorefrontProducts = getServerCatalogProducts;
export const getCachedStorefrontCategories = getServerCategories;
