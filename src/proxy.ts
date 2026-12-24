import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { contentSecurityPolicy, productionSecurityHeaders } from "@/lib/security-headers";

const PUBLIC_PATHS = ["/login", "/forgot-password", "/invite"];
const PUBLIC_API_PATHS = ["/api/auth", "/api/health", "/api/jobs/reminders"];

function withSecurityHeaders(response: NextResponse) {
  for (const header of productionSecurityHeaders()) {
    response.headers.set(header.key, header.value);
  }
  response.headers.set("Content-Security-Policy", contentSecurityPolicy());
  return response;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionCookie = getSessionCookie(request);
  const isPublicPath = PUBLIC_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
  const isPublicApi = PUBLIC_API_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );

  if (!sessionCookie && !isPublicPath && !isPublicApi) {
    if (pathname.startsWith("/api/")) {
      return withSecurityHeaders(
        NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      );
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return withSecurityHeaders(NextResponse.redirect(loginUrl));
  }

  return withSecurityHeaders(NextResponse.next());
}

export const config = {
  matcher: [
    "/((?!api/auth|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
