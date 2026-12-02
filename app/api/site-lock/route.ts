import { centralSiteLockResponse } from "@/lib/maintenanceBilling";
import { NextRequest, NextResponse } from 'next/server';
import { getSiteLockSettings } from '@/lib/siteLockSettings';
import { isValidSiteLockToken, SITE_LOCK_COOKIE } from '@/lib/siteLockAuth';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const HUB_URL = (process.env.TIMZI_HUB_URL || process.env.NEXT_PUBLIC_TIMZI_HUB_URL || "https://overseer.timzi.xyz").replace(/\/$/, "");
const HUB_PROJECT_SLUG = process.env.TIMZI_HUB_PROJECT_SLUG || "blingd";

const unlocked = (authorized = false, settings: Record<string, unknown> = {}) => NextResponse.json(
  {
    isLocked: false,
    unlockAt: null,
    authorized,
    siteLockHeading: settings.siteLockHeading || "BLING'D IS COMING SOON",
    siteLockDescription: settings.siteLockDescription || "The next BLING'D drop unlocks when the countdown reaches zero.",
  },
  { headers: { 'Cache-Control': 'private, no-store, max-age=0' } }
);

async function getBillingLock() {
  try {
    const response = await fetch(`${HUB_URL}/api/project-billing/${encodeURIComponent(HUB_PROJECT_SLUG)}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(4_000),
    });
    if (!response.ok) return null;
    const status = await response.json() as { locked?: unknown; message?: unknown };
    return status.locked === true
      ? { locked: true, message: typeof status.message === "string" ? status.message : "This website is temporarily unavailable while account billing is resolved." }
      : { locked: false, message: null };
  } catch (error) {
    console.error("Hub billing lock check failed; leaving site available:", error);
    return null;
  }
}

function isLocalHostname(hostname: string) {
  const normalized = hostname.toLowerCase();
  return normalized === 'localhost' || normalized === '127.0.0.1' || normalized === '::1' || normalized.endsWith('.localhost');
}

export async function GET(request: NextRequest) {
  const central = await centralSiteLockResponse();
  if (central) return central;
  if (process.env.NODE_ENV !== 'production' || isLocalHostname(request.nextUrl.hostname)) {
    return unlocked(true);
  }

  try {
    const billingLock = await getBillingLock();
    if (billingLock?.locked) {
      return NextResponse.json({
        isLocked: true,
        lockKind: "billing",
        unlockAt: null,
        authorized: false,
        allowPasswordUnlock: false,
        siteLockHeading: "SITE TEMPORARILY UNAVAILABLE",
        siteLockDescription: billingLock.message,
      }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
    }
    const settings = await getSiteLockSettings();

    const configuredLocked = typeof settings.isLocked === 'string'
      ? settings.isLocked === 'true'
      : Boolean(settings.isLocked);
    const unlockAt = settings.unlockAt || null;
    const unlockTime = unlockAt ? new Date(unlockAt).getTime() : null;
    const timerExpired = unlockTime !== null && Number.isFinite(unlockTime) && Date.now() >= unlockTime;

    if (!configuredLocked || timerExpired) return unlocked(false, settings);

    const password = String(settings.lockPassword || 'shealteredherego');
    const authorized = isValidSiteLockToken(request.cookies.get(SITE_LOCK_COOKIE)?.value, password);
    if (authorized) return unlocked(true, settings);

    return NextResponse.json(
      {
        isLocked: true,
        unlockAt,
        authorized: false,
        allowPasswordUnlock: true,
        siteLockHeading: settings.siteLockHeading || "BLING'D IS COMING SOON",
        siteLockDescription: settings.siteLockDescription || "The next BLING'D drop unlocks when the countdown reaches zero.",
      },
      { headers: { 'Cache-Control': 'private, no-store, max-age=0' } }
    );
  } catch (error: unknown) {
    if (!(typeof error === 'object' && error && 'code' in error && error.code === 404)) console.error('Site lock check failed:', error);
    return unlocked(false);
  }
}
