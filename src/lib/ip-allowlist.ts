function ipv4ToInt(value: string) {
  const parts = value.split(".").map((part) => Number(part));
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return null;
  }
  return (
    ((parts[0] ?? 0) << 24) +
    ((parts[1] ?? 0) << 16) +
    ((parts[2] ?? 0) << 8) +
    (parts[3] ?? 0)
  ) >>> 0;
}

export function ipMatchesCidr(ip: string, cidr: string) {
  const [network, prefixRaw] = cidr.split("/");
  const ipInt = ipv4ToInt(ip);
  const networkInt = ipv4ToInt(network ?? "");
  if (ipInt == null || networkInt == null) {
    return ip === cidr;
  }
  const prefix = prefixRaw == null || prefixRaw === "" ? 32 : Number(prefixRaw);
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
    return false;
  }
  const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0;
  return (ipInt & mask) === (networkInt & mask);
}

export function isIpAllowed(ip: string | null | undefined, allowlist: readonly string[]) {
  if (allowlist.length === 0) {
    return true;
  }
  if (!ip) {
    return false;
  }
  const normalized = ip.replace("::ffff:", "");
  return allowlist.some((entry) => ipMatchesCidr(normalized, entry.trim()));
}
