import { NextResponse } from "next/server";
import { getAdminGoogleConfig } from "@/lib/adminGoogleConfig";

export const dynamic = "force-dynamic";

export function GET() {
  const { configured, missing } = getAdminGoogleConfig();
  // Never return configuration values or credential contents.
  return NextResponse.json(
    { version: "google-admin-config-v2", configured, missing },
    { headers: { "Cache-Control": "no-store" } },
  );
}
