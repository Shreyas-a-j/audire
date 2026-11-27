import "server-only";
import type { Snapshot, Summary } from "./types";

async function get(path: string): Promise<unknown> {
  try {
    const response = await fetch(
      `${process.env.BACKEND_URL ?? "http://localhost:8000"}${path}`,
      { cache: "no-store", signal: AbortSignal.timeout(4000) },
    );
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}
function isSummary(value: unknown): value is Summary {
  if (!value || typeof value !== "object") return false;
  const data = value as Record<string, unknown>;
  const school = data.school as Record<string, unknown> | undefined;
  return (
    data.demo_mode === true &&
    !!school &&
    typeof school.name === "string" &&
    typeof school.timezone === "string" &&
    typeof data.teacher_name === "string" &&
    [
      "classrooms",
      "parent_contacts",
      "announcements_count",
      "deliveries",
      "answered_calls",
      "acknowledged_deliveries",
    ].every(
      (key) => typeof data[key] === "number" && Number.isFinite(data[key]),
    ) &&
    Array.isArray(data.announcements) &&
    data.announcements.every(
      (item) =>
        item &&
        typeof item.title === "string" &&
        typeof item.classroom === "string" &&
        typeof item.status === "string",
    ) &&
    !!data.language_preferences &&
    typeof data.language_preferences === "object" &&
    Object.values(data.language_preferences).every(
      (count) => typeof count === "number" && Number.isFinite(count),
    )
  );
}
export async function getSnapshot(): Promise<Snapshot> {
  const [summary, health, ready] = await Promise.all([
    get("/api/v1/demo/summary"),
    get("/healthz"),
    get("/readyz"),
  ]);
  return {
    summary: isSummary(summary) ? summary : null,
    backend: !!health && (health as { status?: string }).status === "ok",
    database: !!ready && (ready as { status?: string }).status === "ready",
    checkedAt: new Date().toISOString(),
  };
}
