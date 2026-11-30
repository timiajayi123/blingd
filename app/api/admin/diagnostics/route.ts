import { NextResponse } from "next/server";
import { Query } from "node-appwrite";
import { isAdminRequest } from "@/lib/adminAuth";
import { getMissingServerAppwriteConfig, getServerAppwriteConfig } from "@/lib/serverAppwriteConfig";
import { serverDatabase } from "@/lib/serverAppwrite";
import { adminAuthFailureDetails } from "@/lib/adminAppwriteRequest";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers });
  const missing = getMissingServerAppwriteConfig();
  if (missing.length) return NextResponse.json({ ok: false, missing, message: `Missing Vercel Production settings: ${missing.join(", ")}. Add them and redeploy.` }, { headers });
  const config = getServerAppwriteConfig();
  const collectionId = process.env.APPWRITE_CATEGORIES_COLLECTION_ID || process.env.NEXT_PUBLIC_APPWRITE_CATEGORIES_COLLECTION_ID || "storefront_categories";
  try {
    await serverDatabase.listDocuments(config.databaseId, collectionId, [Query.limit(1)]);
    return NextResponse.json({ ok: true, missing: [], message: "Appwrite project, API key, database, category collection, and category read access work. Creating categories also requires documents.write permission and fields matching the collection schema; this check does not write test records." }, { headers });
  } catch (error) {
    const details = adminAuthFailureDetails(error);
    const hints: Record<string, string> = {
      project_not_found: "The project ID or regional endpoint is incorrect. Check APPWRITE_PROJECT_ID and APPWRITE_ENDPOINT.",
      database_not_found: "The database ID is incorrect. Check APPWRITE_DATABASE_ID.",
      collection_not_found: "The categories collection does not exist at that ID. Set APPWRITE_CATEGORIES_COLLECTION_ID to its actual ID; the default is storefront_categories.",
      general_unauthorized_scope: "The server API key lacks the required scope. Category loading needs documents.read; creating categories needs documents.write. Use a key from this Appwrite project.",
      user_unauthorized: "Appwrite rejected the server API key. Check APPWRITE_API_KEY belongs to the selected project and is active.",
      project_key_expired: "APPWRITE_API_KEY has expired. Replace it securely in Vercel Production and redeploy.",
    };
    const message = (details.type && hints[details.type]) || (details.code === 401 || details.code === 403
      ? "Appwrite rejected the API key or data permissions. Check its project and documents.read/documents.write scopes."
      : details.code === 404 ? "Database or categories collection not found. Check APPWRITE_DATABASE_ID and APPWRITE_CATEGORIES_COLLECTION_ID."
      : "Could not reach the Appwrite data service. Check APPWRITE_ENDPOINT and the network/TLS failure code below.");
    return NextResponse.json({ ok: false, missing: [], message, failure: details }, { headers });
  }
}
