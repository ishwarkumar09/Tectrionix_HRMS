export function mergeAvailability(
  slots: Array<{ userId: string; status: "BUSY" | "FREE" | "UNKNOWN" }>,
) {
  if (slots.some((slot) => slot.status === "UNKNOWN")) {
    return "UNKNOWN" as const;
  }
  if (slots.some((slot) => slot.status === "BUSY")) {
    return "BUSY" as const;
  }
  return "FREE" as const;
}

export function unknownIsNotFree(status: "BUSY" | "FREE" | "UNKNOWN") {
  return status !== "FREE" ? status : "FREE";
}
