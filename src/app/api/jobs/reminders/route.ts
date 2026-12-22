import { clientKeyFromRequest, consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { runAutomationJobs } from "@/services/automation/jobs";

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
  const result = await runAutomationJobs();
  return Response.json({ ok: true, ...result });
}
