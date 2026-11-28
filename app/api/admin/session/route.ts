import { NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  isAdminRequest,
} from "@/lib/adminAuth";

export async function GET(request: Request) {
  return NextResponse.json({ authenticated: isAdminRequest(request) });
}

export async function POST() {
  return NextResponse.json({ error: "Sign in with an authorized Google account." }, { status: 401 });
}

export async function DELETE() {
  const response = NextResponse.json({ authenticated: false });
  response.cookies.set(ADMIN_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}
