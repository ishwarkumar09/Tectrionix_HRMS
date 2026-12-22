import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";

export function createOAuthState(userId: string) {
  const payload = `${userId}.${randomBytes(16).toString("hex")}.${Date.now()}`;
  const signature = createHmac("sha256", env.BETTER_AUTH_SECRET).update(payload).digest("hex");
  return `${payload}.${signature}`;
}

export function readOAuthState(state: string, maxAgeMs = 10 * 60 * 1000) {
  const parts = state.split(".");
  if (parts.length !== 4) {
    return null;
  }
  const [userId, nonce, issuedAt, signature] = parts;
  const payload = `${userId}.${nonce}.${issuedAt}`;
  const expected = createHmac("sha256", env.BETTER_AUTH_SECRET).update(payload).digest("hex");
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) {
    return null;
  }
  if (Date.now() - Number(issuedAt) > maxAgeMs) {
    return null;
  }
  return userId;
}
