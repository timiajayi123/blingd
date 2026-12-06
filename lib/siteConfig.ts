export const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME || "BLING’D";
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.NODE_ENV === "production" ? "https://blingd.ng" : "http://localhost:3000")
).replace(/\/$/, "");
export const SITE_DESCRIPTION = process.env.NEXT_PUBLIC_SITE_DESCRIPTION || "BLING’D is a Nigerian eyewear and accessories brand founded by @stargyaltee. Shop sunglasses, frames and discover BLING’D Lipshots.";
export const SITE_LOGO_URL = process.env.NEXT_PUBLIC_SITE_LOGO_URL || "/blingd-logo.png";
export const SITE_SOCIAL_IMAGE_URL = process.env.NEXT_PUBLIC_SITE_SOCIAL_IMAGE_URL || "/blingd-social.png";
export const SITE_FAVICON_URL = process.env.NEXT_PUBLIC_SITE_FAVICON_URL || "/blingd-icon.png";
export const SUPPORT_PHONE = process.env.NEXT_PUBLIC_SUPPORT_PHONE || "";
