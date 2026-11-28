// Resolve these at request time so Vercel supplies the deployment's settings.
export function getAdminGoogleConfig() {
  const projectId = (
    process.env.APPWRITE_PROJECT_ID ||
    process.env.APPWRITE_PROJECT ||
    process.env.NEXT_PUBLIC_APPWRITE_PROJECT ||
    process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID || ""
  ).trim();
  const endpoint = (
    process.env.APPWRITE_ENDPOINT ||
    process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT ||
    "https://fra.cloud.appwrite.io/v1"
  ).trim().replace(/\/$/, "");
  const sessionSecret = process.env.ADMIN_SESSION_SECRET || process.env.SITE_LOCK_SESSION_SECRET || process.env.APPWRITE_API_KEY;
  return {
    projectId,
    endpoint,
    configured: Boolean(projectId && !projectId.startsWith("unconfigured_") && sessionSecret),
  };
}
