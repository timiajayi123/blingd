const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const { NextRequest, NextResponse } = require("next/server");

function loadGuard(state) {
  function compile(file, imports) {
    const exports = {};
    const code = ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
    vm.runInNewContext(code, { exports, require: (name) => imports[name], process: { env: {} }, AbortSignal, URL, fetch: async () => {
      if (state.offline) throw new Error("offline");
      return { ok: true, json: async () => state.status };
    } });
    return exports;
  }
  const policy = compile("lib/maintenancePolicy.ts", {});
  return compile("lib/maintenanceBilling.ts", { "next/server": { NextRequest, NextResponse }, "@/lib/maintenancePolicy": policy }).enforceMaintenance;
}
const tier2 = () => ({ locked: false, planCode: "maintenance_10k", planLabel: "Tier 2", monthlyPrice: 10000, allowedAdminFeatures: ["products", "stock", "categories", "orders", "delivery", "settings", "analytics", "revenue", "drops", "waitlist"] });
const request = (path, options) => new NextRequest("https://site.test" + path, options);

test("Tier 2 denies Tier 3 APIs, including filenames with extensions", async () => {
  const guard = loadGuard({ status: tier2() });
  for (const path of ["/api/admin/storage", "/api/admin/storage/file/image.jpg", "/api/admin/broadcasts", "/api/admin/billing", "/api/email/marketing"]) {
    const response = await guard(request(path));
    assert.equal(response.status, 403, path);
    assert.equal((await response.json()).code, "PLAN_FEATURE_LOCKED");
  }
});
test("Tier 2 allows its own features and redirects locked admin pages", async () => {
  const guard = loadGuard({ status: tier2() });
  assert.equal(await guard(request("/api/admin/products")), null);
  assert.equal(await guard(request("/api/analytics/stats")), null);
  const response = await guard(request("/admin/broadcasts"));
  assert.match(response.headers.get("location"), /admin\/maintenance\?feature=broadcasts/);
});
test("generic admin actions cannot bypass the feature check", async () => {
  const guard = loadGuard({ status: tier2() });
  const response = await guard(request("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ collection: "storage", action: "list" }) }));
  assert.equal(response.status, 403);
});
test("Tier 3 enables the extra tools", async () => {
  const status = tier2(); status.allowedAdminFeatures.push("broadcasts", "storage", "billing");
  const guard = loadGuard({ status });
  assert.equal(await guard(request("/api/admin/storage")), null);
  assert.equal(await guard(request("/admin/broadcasts")), null);
});
test("billing suspension blocks the storefront but keeps admin, assets and callbacks available", async () => {
  const status = tier2(); status.locked = true;
  const guard = loadGuard({ status });
  assert.equal((await guard(request("/store"))).status, 503);
  assert.equal(await guard(request("/admin/maintenance")), null);
  assert.equal(await guard(request("/api/paystack/webhook")), null);
  assert.equal(await guard(request("/logo.png")), null);
  assert.equal(await guard(request("/api/admin/auth/google/callback")), null);
});
test("hub outage denies feature access without taking down storefronts or account recovery", async () => {
  const guard = loadGuard({ offline: true });
  assert.equal((await guard(request("/api/admin/storage"))).status, 503);
  assert.equal(await guard(request("/store")), null);
  assert.equal(await guard(request("/admin/maintenance")), null);
});

