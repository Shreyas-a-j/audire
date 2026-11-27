/** Only the application's Phase 3 API surface may be reached through this proxy. */
export function allowedApiPath(parts: string[]): boolean {
  if (!parts.length || parts.some((part) => !/^[A-Za-z0-9_-]+$/.test(part)))
    return false;
  if (parts[0] === "demo") return parts.length === 2 && parts[1] === "session";
  return ["classrooms", "parents", "announcements", "deliveries"].includes(
    parts[0],
  );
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
