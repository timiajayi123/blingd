import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/adminAuth";

const HUB_URL = (process.env.TIMZI_HUB_URL || process.env.NEXT_PUBLIC_TIMZI_HUB_URL || "https://overseer.timzi.xyz").replace(/\/$/, "");
const PROJECT_SLUG = process.env.TIMZI_HUB_PROJECT_SLUG || "blingd";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: NextRequest) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const response = await fetch(`${HUB_URL}/api/project-billing/${encodeURIComponent(PROJECT_SLUG)}`, { cache: "no-store", signal: AbortSignal.timeout(4_000) });
    if (!response.ok) throw new Error("Hub plan status unavailable");
    const data = await response.json() as { allowedAdminFeatures?: unknown; locked?: unknown };
    if (!Array.isArray(data.allowedAdminFeatures)) throw new Error("Invalid Hub feature payload");
    return NextResponse.json({ allowedAdminFeatures: data.allowedAdminFeatures.filter((feature): feature is string => typeof feature === "string"), billingLocked: data.locked === true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Admin feature access lookup failed; preserving access:", error);
    // Failing open avoids taking a client admin panel away if the hub has a brief outage.
    return NextResponse.json({ allowedAdminFeatures: null, billingLocked: false }, { headers: { "Cache-Control": "private, no-store" } });
  }
}
