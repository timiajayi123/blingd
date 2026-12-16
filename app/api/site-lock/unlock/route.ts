import { centralSiteLockResponse } from "@/lib/maintenanceBilling";
import { NextRequest, NextResponse } from 'next/server';
import { Config } from '@/lib/appwriteConfig';
import { serverDatabase } from '@/lib/serverAppwrite';
import { configuredSiteLockPassword, createSiteLockToken, passwordsMatch, SITE_LOCK_COOKIE, SITE_LOCK_SESSION_SECONDS } from '@/lib/siteLockAuth';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const central = await centralSiteLockResponse();
  if (central) return NextResponse.json({ error: "This site is managed in Overseer. Contact the site owner." }, { status: 403 });
  try {
    const { password = '' } = await request.json();
    // Use the same server Appwrite client as the lock-status route. This keeps
    // the password check on the BLING'D Hub configuration in every deployment.
    const settings: any = await serverDatabase.getDocument(
      Config.databaseId,
      Config.settingsCollectionId,
      'global_settings'
    );
    const expectedPassword = configuredSiteLockPassword(settings.lockPassword);
    if (!expectedPassword) return NextResponse.json({ error: 'Site unlock is not configured. Contact the site owner.' }, { status: 403 });

    if (!passwordsMatch(String(password), expectedPassword)) {
      return NextResponse.json({ error: 'Invalid passcode' }, { status: 401 });
    }

    const token = createSiteLockToken(expectedPassword);
    if (!token) {
      return NextResponse.json({ error: 'Site lock session is not configured' }, { status: 500 });
    }

    const response = NextResponse.json({ success: true });
    response.cookies.set(SITE_LOCK_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: SITE_LOCK_SESSION_SECONDS,
    });
    response.headers.set('Cache-Control', 'private, no-store, max-age=0');
    return response;
  } catch (error) {
    console.error('Site lock unlock failed:', error);
    return NextResponse.json({ error: 'Could not verify passcode' }, { status: 500 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ success: true });
  response.cookies.set(SITE_LOCK_COOKIE, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  response.headers.set('Cache-Control', 'private, no-store, max-age=0');
  return response;
}
