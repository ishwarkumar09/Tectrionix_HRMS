import { auth } from "@/lib/auth";
import { clientKeyFromRequest, consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { toNextJsHandler } from "better-auth/next-js";

const handler = toNextJsHandler(auth);

export const GET = handler.GET;

export async function POST(request: Request) {
  const pathname = new URL(request.url).pathname;
  if (pathname.includes("/sign-in")) {
    const limited = consumeRateLimit(clientKeyFromRequest(request, "login"), 10, 60_000);
    if (!limited.allowed) {
      return rateLimitResponse(limited.retryAfterMs);
    }
  }
  return handler.POST(request);
}
