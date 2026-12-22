import { NextResponse } from "next/server";
import { createOAuthState } from "@/lib/oauth-state";
import { limitSensitiveRequest } from "@/lib/sensitive-request";
import { getCurrentUser } from "@/lib/session";
import { googleAuthorizeUrl, googleCalendarConfigured } from "@/services/calendar/google";

export async function GET(request: Request) {
  const limited = limitSensitiveRequest(request, "calendar-oauth-google", 20);
  if (limited) {
    return limited;
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.redirect(new URL("/login", process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"));
  }
  if (!googleCalendarConfigured()) {
    return NextResponse.json(
      { error: "Google Calendar credentials are not configured." },
      { status: 503 },
    );
  }
  return NextResponse.redirect(googleAuthorizeUrl(createOAuthState(user.id)));
}
