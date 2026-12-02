import { NextResponse } from "next/server";
import { readMaintenanceStatus } from "@/lib/maintenanceBilling";
export const dynamic = "force-dynamic";
export async function GET() {
  try { return NextResponse.json(await readMaintenanceStatus(), { headers: { "Cache-Control": "no-store" } }); }
  catch { return NextResponse.json({ error: "Plan access is temporarily unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } }); }
}

