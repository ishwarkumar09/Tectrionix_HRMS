import {
  clientKeyFromRequest,
  consumeRateLimit,
  rateLimitResponse,
} from "@/lib/rate-limit";

export function limitSensitiveRequest(request: Request, prefix: string) {
  const result = consumeRateLimit(clientKeyFromRequest(request, prefix), 30, 60_000);
  if (!result.allowed) {
    return rateLimitResponse(result.retryAfterMs);
  }
  return null;
}
