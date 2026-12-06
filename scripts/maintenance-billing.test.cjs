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
  const branding = compile("lib/timziSiteLockBranding.ts", {});
  const closure = compile("lib/siteClosure.ts", { "./timziSiteLockBranding": branding });
  const service = compile("lib/maintenanceBilling.ts", { "next/server": { NextRequest, NextResponse }, "@/lib/maintenancePolicy": policy, "@/lib/siteClosure": closure });
  return Object.assign(service.enforceMaintenance, { centralStatus: service.centralSiteLockResponse });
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

test("owner maintenance locks apply exact display text and escape HTML", async () => {
  const status = tier2();
  status.siteControl = { managed: true, mode: "maintenance", locked: true, heading: "Store upgrades", message: '<script>alert("x")</script> Back soon & thanks!', unlockAt: null };
  const guard = loadGuard({ status });
  const response = await guard(request("/store"));
  const html = await response.text();
  assert.equal(response.status, 503);
  assert.ok(html.includes("Store upgrades"));
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(!html.includes('<script>alert("x")</script>'));
  assert.equal(await guard(request("/admin")), null);
  assert.equal(await guard(request("/api/site-lock/unlock", { method: "POST" })), null);
});

test("an expired scheduled owner lock and explicit open both release the storefront", async () => {
  const status = tier2();
  status.siteControl = { managed: true, mode: "locked", locked: true, heading: "Closed", message: "Back soon", unlockAt: "2000-01-01T00:00:00Z" };
  const guard = loadGuard({ status });
  assert.equal(await guard(request("/")), null);
  status.siteControl.mode = "open"; status.siteControl.unlockAt = null;
  assert.equal(await guard(request("/")), null);
});

test("billing suspensions retain priority and display their saved message", async () => {
  const status = tier2(); status.locked = true; status.message = "Please contact TIMZI about your renewal.";
  status.siteControl = { managed: true, mode: "open", locked: false, heading: "", message: "", unlockAt: null };
  const response = await loadGuard({ status })(request("/"));
  assert.equal(response.status, 503);
  assert.ok((await response.text()).includes(status.message));
});

test("the shared status adapter supports T Cute and other storefronts and disables password bypass", async () => {
  const status = tier2();
  status.siteControl = { managed: true, mode: "maintenance", locked: true, heading: "Updating our shop", message: "Back soon", unlockAt: null };
  const guard = loadGuard({ status });
  const data = await (await guard.centralStatus()).json();
  assert.equal(data.isLocked, true);
  assert.equal(data.siteLockHeading, status.siteControl.heading);
  assert.equal(data.lock.enabled, true);
  assert.equal(data.lock.title, status.siteControl.heading);
  assert.equal(data.allowPasswordUnlock, false);
  assert.equal(data.lock.hasPassword, false);
  status.siteControl.mode = "open";
  const open = await (await guard.centralStatus()).json();
  assert.equal(open.isLocked, false);
  assert.equal(open.lock.enabled, false);
  status.siteControl.managed = false;
  assert.equal(await guard.centralStatus(), null);
});

test("product URLs containing dots cannot bypass a site lock", async () => {
  const status = tier2(); status.locked = true;
  assert.equal((await loadGuard({ status })(request("/product-details/item.jpg"))).status, 503);
});

