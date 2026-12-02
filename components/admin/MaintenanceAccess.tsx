"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import { featureForPath, type MaintenanceStatus } from "@/lib/maintenancePolicy";

let cachedStatus: MaintenanceStatus | null = null;
let checkedAt = 0;
let inFlight: Promise<MaintenanceStatus | null> | null = null;
function fetchStatus() {
  if (cachedStatus && Date.now() - checkedAt < 20000) return Promise.resolve(cachedStatus);
  if (!inFlight) inFlight = fetch("/api/maintenance-billing", { cache: "no-store" }).then(async (response) => {
    if (!response.ok) return null;
    const data = await response.json() as MaintenanceStatus;
    if (!Array.isArray(data.allowedAdminFeatures)) return null;
    cachedStatus = data; checkedAt = Date.now(); return data;
  }).catch(() => null).finally(() => { inFlight = null; });
  return inFlight;
}

export function useMaintenanceStatus() {
  const [status, setStatus] = useState<MaintenanceStatus | null>(null);
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const data = await fetchStatus();
        if (active && data) setStatus(data);
      } catch { /* Keep the last known plan on a temporary network failure. */ }
    };
    void refresh();
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void refresh(); }, 60000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);
  return status;
}

export function MaintenanceNavLink(props: React.ComponentProps<typeof Link>) {
  const status = useMaintenanceStatus();
  const feature = typeof props.href === "string" ? featureForPath(props.href) : null;
  if (feature && status && !status.allowedAdminFeatures.includes(feature)) return <span className={props.className} aria-disabled="true" title="Upgrade your maintenance plan to unlock" style={{ display: "flex", alignItems: "center", gap: 12, opacity: .4, cursor: "not-allowed" }}>{props.children}<Lock size={14} aria-label="Locked by plan" /></span>;
  return <Link {...props} />;
}

export function MaintenanceSummary() {
  const status = useMaintenanceStatus();
  return <section style={{ padding: 24, border: "1px solid #8885", borderRadius: 16, marginBottom: 24 }}>
    <h2 style={{ fontSize: 20, fontWeight: 700 }}>Maintenance plan</h2>
    {status ? <><p>{status.planLabel} · {status.monthlyPrice ? `₦${status.monthlyPrice.toLocaleString("en-NG")} / month` : "Site fee agreement"}</p><p>{status.locked ? "Site access is suspended for billing. Contact TIMZI." : "Site access is active."}</p><p>Contact TIMZI to upgrade your plan or confirm a maintenance payment.</p></> : <p>Checking plan… If this persists, refresh the page or contact TIMZI.</p>}
    <p style={{ marginTop: 12 }}>Tier 2 · ₦10,000: products, stock, categories, orders, delivery, settings, analytics, revenue, drops and waitlist.</p>
    <p>Tier 3 · ₦15,000: Tier 2 plus email broadcasts, storage and service subscriptions, where available on this site.</p>
  </section>;
}

