import { clientKeyFromRequest, consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { runNotificationReminders } from "@/services/notifications/reminders";

export async function POST(request: Request) {
  const limited = consumeRateLimit(clientKeyFromRequest(request, "reminders"), 10, 60_000);
  if (!limited.allowed) {
    return rateLimitResponse(limited.retryAfterMs);
  }
  const secret = process.env.CRON_SECRET;
  const provided = request.headers.get("authorization");
  if (!secret || provided !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  await runNotificationReminders();
  return Response.json({ ok: true });
}
