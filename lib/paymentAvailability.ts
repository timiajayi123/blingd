// Credentials alone must never activate checkout during a hosting migration.
export function paymentsEnabled() {
  return process.env.BLINGD_PAYMENTS_ENABLED === "true";
}
export const paymentsUnavailable = () => Response.json({ error: "Online payments are not enabled yet.", code: "PAYMENTS_DISABLED" }, { status: 503, headers: { "Cache-Control": "no-store" } });
