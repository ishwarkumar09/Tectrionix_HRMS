import type { Instrumentation } from "next";
import { logServerError } from "@/lib/safe-log";

// Next.js prints the stack trace; this adds which route failed. The route
// pattern is logged instead of the URL because URLs can hold invite tokens.
export const onRequestError: Instrumentation.onRequestError = (error, request, context) => {
  logServerError(`${context.routeType} ${request.method} ${context.routePath}`, error);
};
