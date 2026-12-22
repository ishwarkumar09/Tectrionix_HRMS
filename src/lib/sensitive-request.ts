import { clientKeyFromRequest, consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export function limitSensitiveRequest(request: Request, prefix: string, limit = 30) {
  const limited = consumeRateLimit(clientKeyFromRequest(request, prefix), limit, 60_000);
  if (!limited.allowed) {
    return rateLimitResponse(limited.retryAfterMs);
  }
  return null;
}
