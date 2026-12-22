import { eq } from "drizzle-orm";
import { db } from "@/db";
import { calendarConnections } from "@/db/schema";
import { getCalendarConnection } from "@/db/queries/meetings";
import { decryptSecret, encryptSecret } from "@/lib/secret-box";
import {
  exchangeGoogleCode,
  googleCalendarConfigured,
  googlePrimaryCalendar,
  refreshGoogleToken,
} from "@/services/calendar/google";
import {
  exchangeMicrosoftCode,
  microsoftAccount,
  microsoftCalendarConfigured,
  refreshMicrosoftToken,
} from "@/services/calendar/microsoft";

export function calendarProviderConfigured(provider: "GOOGLE" | "MICROSOFT") {
  return provider === "GOOGLE" ? googleCalendarConfigured() : microsoftCalendarConfigured();
}

export async function saveGoogleConnection(userId: string, code: string) {
  const tokens = await exchangeGoogleCode(code);
  const calendar = await googlePrimaryCalendar(tokens.access_token!);
  const existing = await getCalendarConnection(userId, "GOOGLE");
  const values = {
    userId,
    provider: "GOOGLE",
    accountEmail: calendar.accountEmail,
    calendarId: calendar.calendarId,
    encryptedAccessToken: encryptSecret(tokens.access_token!),
    encryptedRefreshToken: tokens.refresh_token
      ? encryptSecret(tokens.refresh_token)
      : existing?.encryptedRefreshToken ?? null,
    accessTokenExpiresAt: new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000),
    status: "CONNECTED",
    lastError: null,
    updatedAt: new Date(),
  };
  if (existing) {
    await db.update(calendarConnections).set(values).where(eq(calendarConnections.id, existing.id));
    return existing.id;
  }
  const [created] = await db.insert(calendarConnections).values(values).returning({ id: calendarConnections.id });
  return created.id;
}

export async function saveMicrosoftConnection(userId: string, code: string) {
  const tokens = await exchangeMicrosoftCode(code);
  const accountEmail = await microsoftAccount(tokens.access_token!);
  const existing = await getCalendarConnection(userId, "MICROSOFT");
  const values = {
    userId,
    provider: "MICROSOFT",
    accountEmail,
    calendarId: "me",
    encryptedAccessToken: encryptSecret(tokens.access_token!),
    encryptedRefreshToken: tokens.refresh_token
      ? encryptSecret(tokens.refresh_token)
      : existing?.encryptedRefreshToken ?? null,
    accessTokenExpiresAt: new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000),
    status: "CONNECTED",
    lastError: null,
    updatedAt: new Date(),
  };
  if (existing) {
    await db.update(calendarConnections).set(values).where(eq(calendarConnections.id, existing.id));
    return existing.id;
  }
  const [created] = await db.insert(calendarConnections).values(values).returning({ id: calendarConnections.id });
  return created.id;
}

export async function disconnectCalendar(userId: string, provider: "GOOGLE" | "MICROSOFT") {
  const existing = await getCalendarConnection(userId, provider);
  if (!existing) {
    return;
  }
  await db
    .update(calendarConnections)
    .set({
      encryptedAccessToken: null,
      encryptedRefreshToken: null,
      accessTokenExpiresAt: null,
      status: "DISCONNECTED",
      lastError: null,
      updatedAt: new Date(),
    })
    .where(eq(calendarConnections.id, existing.id));
}

export async function getValidAccessToken(userId: string, provider: "GOOGLE" | "MICROSOFT") {
  const connection = await getCalendarConnection(userId, provider);
  if (!connection || connection.status !== "CONNECTED" || !connection.encryptedAccessToken) {
    throw new Error(`${provider === "GOOGLE" ? "Google" : "Microsoft"} Calendar is not connected.`);
  }
  const expiresAt = connection.accessTokenExpiresAt?.getTime() ?? 0;
  if (expiresAt - Date.now() > 60_000) {
    return { connection, accessToken: decryptSecret(connection.encryptedAccessToken) };
  }
  if (!connection.encryptedRefreshToken) {
    throw new Error("Calendar connection expired. Reconnect the provider.");
  }
  const refreshToken = decryptSecret(connection.encryptedRefreshToken);
  const tokens =
    provider === "GOOGLE" ? await refreshGoogleToken(refreshToken) : await refreshMicrosoftToken(refreshToken);
  await db
    .update(calendarConnections)
    .set({
      encryptedAccessToken: encryptSecret(tokens.access_token!),
      encryptedRefreshToken: tokens.refresh_token
        ? encryptSecret(tokens.refresh_token)
        : connection.encryptedRefreshToken,
      accessTokenExpiresAt: new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000),
      status: "CONNECTED",
      lastError: null,
      updatedAt: new Date(),
    })
    .where(eq(calendarConnections.id, connection.id));
  return { connection, accessToken: tokens.access_token! };
}
