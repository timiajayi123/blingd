export type MaintenanceStatus = {
  message?: string | null; siteControl?: import("@/lib/siteClosure").SiteControl;
  locked: boolean; allowedAdminFeatures: string[]; planCode: string; planLabel: string; monthlyPrice: number;
};

export function featureForPath(path: string): string | null {
  const section = path.replace(/^\/api\/admin\//, "").replace(/^\/admin\//, "").split("/")[0];
  const aliases: Record<string, string> = { "delivery-locations": "delivery", "home-config": "settings", "site-lock": "settings", team: "settings", coupons: "settings", "social-media": "broadcasts", subcategories: "categories" };
  const features = ["analytics", "revenue", "products", "drops", "stock", "categories", "orders", "broadcasts", "waitlist", "storage", "delivery", "settings", "billing"];
  return aliases[section] || (features.includes(section) ? section : null);
}

