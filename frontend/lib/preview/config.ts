/** Explicit build-time opt-in. Never falls back from an unavailable backend. */
export const PREVIEW_MODE = process.env.NEXT_PUBLIC_PREVIEW_MODE === "true";
export const PREVIEW_STORAGE_KEY = "audire:browser-preview:v1";
export function previewCopy(text: string): string {
  if (!PREVIEW_MODE) return text;
  return text
    .replaceAll("container restart", "return visit on this browser")
    .replaceAll("PostgreSQL", "this browser’s preview storage")
    .replaceAll("the school database", "this browser’s preview storage")
    .replaceAll("school database", "browser preview storage")
    .replaceAll("the database", "browser preview storage")
    .replaceAll("School database", "Browser preview storage")
    .replaceAll("database", "browser storage")
    .replaceAll("the backend", "the browser preview")
    .replaceAll("backend events", "browser preview events")
    .replaceAll("persistent worker", "browser preview queue")
    .replaceAll("Persistent jobs", "Browser preview jobs")
    .replaceAll("The server will validate", "The browser preview will check")
    .replaceAll(
      "Server configuration only",
      "Browser preview only · no provider connections",
    );
}
