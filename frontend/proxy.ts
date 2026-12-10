import { NextResponse, type NextRequest } from "next/server";

const TOKEN_COOKIE = "pr_token";

/** Redirects signed-out users away from app pages, and signed-in users away from /login. */
export function proxy(req: NextRequest) {
  const signedIn = Boolean(req.cookies.get(TOKEN_COOKIE)?.value);
  const { pathname } = req.nextUrl;
  if (!signedIn && (pathname.startsWith("/dashboard") || pathname.startsWith("/onboarding"))) {
    const url = new URL("/login", req.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  if (signedIn && pathname === "/login") return NextResponse.redirect(new URL("/dashboard", req.url));
  return NextResponse.next();
}

export const config = { matcher: ["/dashboard/:path*", "/onboarding/:path*", "/login"] };
