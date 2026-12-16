import { centralSiteLockResponse } from "@/lib/maintenanceBilling";
import { NextRequest, NextResponse } from 'next/server';
import { getSiteLockSettings } from '@/lib/siteLockSettings';
import { configuredSiteLockPassword, isValidSiteLockToken, SITE_LOCK_COOKIE } from '@/lib/siteLockAuth';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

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

export async function GET(request: NextRequest) {
  const central = await centralSiteLockResponse();
  if (central) return central;
  if (process.env.NODE_ENV !== 'production') {
    return unlocked(true);
  }

  try {
    // Central billing/site control was already checked through its shared cache.
    const settings = await getSiteLockSettings();

    const configuredLocked = typeof settings.isLocked === 'string'
      ? settings.isLocked === 'true'
      : Boolean(settings.isLocked);
    const unlockAt = settings.unlockAt || null;
    const unlockTime = unlockAt ? new Date(unlockAt).getTime() : null;
    const timerExpired = unlockTime !== null && Number.isFinite(unlockTime) && Date.now() >= unlockTime;

    if (!configuredLocked || timerExpired) return unlocked(false, settings);

    const password = configuredSiteLockPassword(settings.lockPassword);
    const authorized = Boolean(password && isValidSiteLockToken(request.cookies.get(SITE_LOCK_COOKIE)?.value, password));
    if (authorized) return unlocked(true, settings);

    return NextResponse.json(
      {
        isLocked: true,
        unlockAt,
        authorized: false,
        allowPasswordUnlock: Boolean(password),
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
