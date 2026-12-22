"use server";

import { recordAppError } from "@/db/queries/readiness";
import { sanitizeLogText } from "@/lib/safe-log";
import { getCurrentUser } from "@/lib/session";

export async function recordClientErrorAction(input: {
  digest?: string;
  message?: string;
  path?: string;
}) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return;
    }
    await recordAppError({
      digest: input.digest ? sanitizeLogText(input.digest, 80) : null,
      message: sanitizeLogText(input.message || "Client error"),
      path: input.path ? sanitizeLogText(input.path, 160) : null,
    });
  } catch {
    // Error recording must not replace the original page error.
  }
}
