/** Only the application's scoped application API surface may be reached through this proxy. */
export function allowedApiPath(parts: string[]): boolean {
  if (!parts.length || parts.some((part) => !/^[A-Za-z0-9_-]+$/.test(part)))
    return false;
  if (parts[0] === "pilot")
    return parts.length === 2 && ["session", "contacts"].includes(parts[1]);
  if (parts[0] === "demo")
    return parts.length === 2 && ["session", "workflow"].includes(parts[1]);
  return [
    "classrooms",
    "parents",
    "announcements",
    "deliveries",
    "delivery-summary",
    "communication-analytics",
    "integration-status",
  ].includes(parts[0]);
}
export function sameOriginMutation(
  method: string,
  origin: string | null,
  host: string | null,
  protocol = "http:",
): boolean {
  if (["GET", "HEAD"].includes(method) || !origin) return true;
  try {
    const parsed = new URL(origin);
    return parsed.host === host && parsed.protocol === protocol;
  } catch {
    return false;
  }
}

/** The password-free workspace is local-only; reject DNS-rebinding hostnames. */
export function localDemoHost(host: string | null): boolean {
  if (!host) return false;
  try {
    const parsed = new URL(`http://${host}`);
    return (
      !parsed.username &&
      !parsed.password &&
      ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname)
    );
  } catch {
    return false;
  }
}
