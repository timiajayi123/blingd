import {
  getCachedStorefrontCategories,
  getCachedStorefrontProducts,
} from "@/lib/cachedCatalog";
import StorefrontShopClient from "@/app/storefront/StorefrontShopClient";
import { getServerSubcategories } from "@/lib/serverCatalog";
import { Metadata } from "next";
import { withSocialPreview } from "@/lib/socialMetadata";

export const metadata: Metadata = withSocialPreview({
  title: "Shop",
  description:
    "Shop BLING’D sunglasses, frames and accessories. Explore current collections and new arrivals.",
  alternates: { canonical: "/store" },
  openGraph: { url: "/store" },
});

export const revalidate = 900;

export default async function StorefrontShopPage() {
  try {
    const [products, categories, subcategories] = await Promise.all([
      getCachedStorefrontProducts(),
      getCachedStorefrontCategories(),
      getServerSubcategories(),
    ]);

    // Filter out coming soon products for the main shop
    const activeProducts = products.filter((p: any) => !p.comingSoon);

    return (
      <div className="shop-page min-h-screen bg-black pb-12 text-white">
        <div className="shop-edge-glow" aria-hidden="true" />
        <div className="container mx-auto px-4">
          <StorefrontShopClient
            products={activeProducts}
            categories={categories}
            subcategories={subcategories}
          />
        </div>
      </div>
    );
  } catch (err) {
    console.error("Failed to load BLING’D shop:", err);
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-white p-6 font-mono uppercase tracking-widest text-black">
        System Error: Failed to acquire assets.
      </div>
    );
  }
}
