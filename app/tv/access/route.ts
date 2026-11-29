import { NextResponse } from "next/server";
import { authorizeTvKey, TV_COOKIE } from "@/lib/tv-auth";

export async function GET(request: Request) {
  const key = new URL(request.url).searchParams.get("key") ?? "";
  if (!key || !(await authorizeTvKey(key))) {
    return NextResponse.redirect(new URL("/tv?error=unauthorized", request.url));
  }

  const response = NextResponse.redirect(new URL("/tv", request.url));
  response.cookies.set(TV_COOKIE, key, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return response;
}
