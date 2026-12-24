import { pingDatabase } from "@/db/queries/readiness";
import { logServerError } from "@/lib/safe-log";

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
