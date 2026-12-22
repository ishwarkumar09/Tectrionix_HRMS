import { NextResponse } from "next/server";
import { createOAuthState } from "@/lib/oauth-state";
import { limitSensitiveRequest } from "@/lib/sensitive-request";
import { getCurrentUser } from "@/lib/session";
import { microsoftAuthorizeUrl, microsoftCalendarConfigured } from "@/services/calendar/microsoft";

export async function GET(request: Request) {
  const limited = limitSensitiveRequest(request, "calendar-oauth-microsoft", 20);
  if (limited) {
    return limited;
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.redirect(new URL("/login", process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"));
  }
  if (!microsoftCalendarConfigured()) {
    return NextResponse.json(
      { error: "Microsoft Calendar credentials are not configured." },
      { status: 503 },
    );
  }
  return NextResponse.redirect(microsoftAuthorizeUrl(createOAuthState(user.id)));
}
