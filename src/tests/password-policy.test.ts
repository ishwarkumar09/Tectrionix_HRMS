import { describe, expect, it } from "vitest";
import { MIN_PASSWORD_LENGTH, passwordLengthError } from "@/lib/password-policy";

describe("password policy", () => {
  it("requires at least 12 characters", () => {
    expect(MIN_PASSWORD_LENGTH).toBe(12);
    expect(passwordLengthError("short")).toBe(
      "Password must be at least 12 characters.",
    );
    expect(passwordLengthError("long-enough-pw")).toBeNull();
  });
});
