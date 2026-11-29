import "server-only";
import { PREVIEW_MODE } from "./preview/config";
import { initialPreview, previewSnapshot } from "./preview/engine";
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
  if (PREVIEW_MODE) return previewSnapshot(initialPreview());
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

/** Demo access is separate from any future production identity provider. */
export async function getDemoSession(): Promise<{
  demo: true;
  teacher: { id: string; name: string };
  school: { id: string; name: string };
} | null> {
  if (PREVIEW_MODE) return { demo: true, teacher: { id: "preview-teacher", name: "Demonstration teacher" }, school: { id: "preview-school", name: "AUDIRE browser preview school" } };
  const { cookies } = await import("next/headers");
  const token = (await cookies()).get("audire_demo")?.value;
  if (!token) return null;
  try {
    const response = await fetch(
      `${process.env.BACKEND_URL ?? "http://localhost:8000"}/api/v1/demo/session`,
      {
        headers: { Cookie: `audire_demo=${encodeURIComponent(token)}` },
        cache: "no-store",
        signal: AbortSignal.timeout(4000),
      },
    );
    if (!response.ok) return null;
    const session = await response.json();
    return session.demo === true && session.teacher?.id && session.school?.id
      ? session
      : null;
  } catch {
    return null;
  }
}
