import { logServerWarning } from "@/lib/safe-log";

export type ActionErrorCode = "INCOMPLETE_DESCENDANTS";

export type ActionResult<T = undefined> =
  | { success: true; data: T }
  | {
      success: false;
      error: string;
      code?: ActionErrorCode;
      incompleteDescendants?: number;
    };

export function ok<T>(data: T): ActionResult<T> {
  return { success: true, data };
}

export function fail(
  error: string,
  extra?: { code?: ActionErrorCode; incompleteDescendants?: number },
): ActionResult<never> {
  logServerWarning("action.failed", error);
  return { success: false, error, ...extra };
}
