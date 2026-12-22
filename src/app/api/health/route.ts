import { pingDatabase, recordAppError } from "@/db/queries/readiness";
import { logServerError, safeErrorMessage } from "@/lib/safe-log";

export async function GET() {
  try {
    await pingDatabase();
    return Response.json(
      {
        ok: true,
        database: "up",
        time: new Date().toISOString(),
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (error) {
    logServerError("health", error);
    try {
      await recordAppError({
        message: safeErrorMessage(error),
        path: "/api/health",
      });
    } catch {
      // Health must still return 503 if error recording fails.
    }
    return Response.json(
      {
        ok: false,
        database: "down",
        time: new Date().toISOString(),
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
