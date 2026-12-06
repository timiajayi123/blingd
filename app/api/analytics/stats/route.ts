import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/adminAuth";
import { getVercelAnalyticsDashboard } from "@/lib/vercelAnalytics";
import { getAppwriteAnalyticsDashboard } from "@/lib/appwriteAnalytics";

export async function GET(request: Request) {
  if (!isAdminRequest(request))
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { searchParams } = new URL(request.url);
    const requestedRange = searchParams.get("range") || "24h";
    const range = ["24h", "7d", "30d"].includes(requestedRange)
      ? requestedRange
      : "24h";
    return NextResponse.json(process.env.ANALYTICS_PROVIDER === "appwrite" ? await getAppwriteAnalyticsDashboard(request, range) : await getVercelAnalyticsDashboard(range), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error: any) {
    console.error("Analytics API error:", error);
    return NextResponse.json(
      { error: error?.message || "Could not load analytics." },
      { status: 503 },
    );
  }
}
