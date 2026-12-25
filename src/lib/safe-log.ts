const SECRET_PATTERN =
  /(password|passwd|secret|token|authorization|cookie|set-cookie|api[_-]?key|bank|iban|pan|aadhaar)/gi;

export function sanitizeLogText(value: string, maxLength = 240) {
  return value
    .replace(SECRET_PATTERN, "[redacted]")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted-email]")
    .replace(/\b\d{9,18}\b/g, "[redacted-number]")
    .slice(0, maxLength);
}

export function safeErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return sanitizeLogText(error.message);
  }
  return "Unexpected error";
}

export function logServerWarning(scope: string, message: string) {
  console.warn(`[warn] [${scope}] ${sanitizeLogText(message)}`);
}

export function logServerError(scope: string, error: unknown) {
  console.error(`[${scope}] ${safeErrorMessage(error)}`);
}
