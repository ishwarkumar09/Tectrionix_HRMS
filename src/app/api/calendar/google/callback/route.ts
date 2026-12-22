import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { readOAuthState } from "@/lib/oauth-state";
import { limitSensitiveRequest } from "@/lib/sensitive-request";
import { getCurrentUser } from "@/lib/session";
import { saveGoogleConnection } from "@/services/calendar/connections";
import { googleCalendarConfigured } from "@/services/calendar/google";

export async function GET(request: Request) {
  const limited = limitSensitiveRequest(request, "calendar-oauth-google-callback", 20);
  if (limited) {
    return limited;
  }
  const url = new URL(request.url);
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.redirect(new URL("/login", env.NEXT_PUBLIC_APP_URL));
  }
  if (!googleCalendarConfigured()) {
    return NextResponse.redirect(new URL("/calendars?error=google-unconfigured", env.NEXT_PUBLIC_APP_URL));
  }
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const stateUserId = state ? readOAuthState(state) : null;
  if (!code || !stateUserId || stateUserId !== user.id) {
    return NextResponse.redirect(new URL("/calendars?error=google-oauth", env.NEXT_PUBLIC_APP_URL));
  }
  try {
    await saveGoogleConnection(user.id, code);
    return NextResponse.redirect(new URL("/calendars?connected=google", env.NEXT_PUBLIC_APP_URL));
  } catch {
    return NextResponse.redirect(new URL("/calendars?error=google-token", env.NEXT_PUBLIC_APP_URL));
  }
}
