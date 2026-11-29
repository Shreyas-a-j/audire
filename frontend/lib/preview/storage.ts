import {
  handlePreview,
  initialPreview,
  PreviewError,
  previewSnapshot,
  type PreviewState,
} from "./engine.ts";
import { PREVIEW_STORAGE_KEY } from "./config.ts";
import type { Snapshot } from "../types";
export type PreviewStorage = Pick<Storage, "getItem" | "setItem">;
function read(storage: PreviewStorage): PreviewState {
  let raw: string | null;
  try {
    raw = storage.getItem(PREVIEW_STORAGE_KEY);
  } catch {
    throw new PreviewError(
      "Browser storage is unavailable. Enable site storage to use this preview; changes were not saved.",
    );
  }
  if (!raw) return initialPreview();
  try {
    if (raw.length > 5_000_000) throw new Error();
    const s = JSON.parse(raw) as PreviewState;
    if (
      s.version !== 1 ||
      !Array.isArray(s.classrooms) ||
      s.classrooms.length > 30 ||
      !Array.isArray(s.parents) ||
      s.parents.length > 100 ||
      !Array.isArray(s.announcements) ||
      s.announcements.length > 100 ||
      !Array.isArray(s.deliveries) ||
      s.deliveries.length > 500 ||
      !s.languages ||
      typeof s.languages !== "object" ||
      Array.isArray(s.languages)
    )
      throw new Error();
    if (
      !s.classrooms.every(
        (c) =>
          typeof c.id === "string" &&
          typeof c.name === "string" &&
          typeof c.isArchived === "boolean",
      ) ||
      !s.parents.every(
        (p) =>
          typeof p.id === "string" &&
          Array.isArray(p.classroomIds) &&
          p.phone === null &&
          ["en", "hi", "kn"].includes(p.language),
      ) ||
      !s.announcements.every(
        (a) =>
          typeof a.id === "string" &&
          typeof a.title === "string" &&
          typeof a.text === "string" &&
          Array.isArray(a.classroomIds) &&
          Array.isArray(a.recipientIds) &&
          Number.isInteger(a.revision),
      ) ||
      !s.deliveries.every(
        (d) =>
          d.mode === "simulation" &&
          typeof d.queuedAt === "string" &&
          Array.isArray(d.events) &&
          Array.isArray(d.attempts),
      )
    )
      throw new Error();
    return s;
  } catch {
    throw new PreviewError(
      "Saved preview data is unreadable or incompatible. Use Reset preview data to start again. No saved data was overwritten.",
    );
  }
}
export function previewRequest<T>(
  storage: PreviewStorage,
  path: string,
  init: RequestInit = {},
): T {
  if (init.signal?.aborted)
    throw new DOMException("Request aborted", "AbortError");
  const state = read(storage);
  let body: unknown = {};
  if (init.body) {
    if (typeof init.body !== "string" || init.body.length > 20000)
      throw new PreviewError("Invalid preview request body.");
    try {
      body = JSON.parse(init.body);
    } catch {
      throw new PreviewError("Invalid preview JSON.");
    }
  }
  let result: unknown;
  try {
    result = handlePreview(state, path, init.method ?? "GET", body);
  } catch (error) {
    if (error instanceof PreviewError) throw error;
    throw new PreviewError(
      "The preview could not apply this action. Check the input or reset incompatible preview data. Nothing was saved.",
    );
  }
  // Every request is synchronous: no interleaved read/await/write transaction.
  // A failed write must never produce a successful save notification.
  try {
    storage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(state));
  } catch {
    throw new PreviewError(
      "Preview changes could not be saved. Browser storage is blocked or full. Free storage or reset the preview.",
    );
  }
  return structuredClone(result) as T;
}
export function storedPreviewSnapshot(
  storage: PreviewStorage,
): Snapshot | null {
  try {
    return previewSnapshot(read(storage));
  } catch {
    return null;
  }
}

/** Accessing window.localStorage itself can throw under browser privacy policies. */
export function browserPreviewSnapshot(): Snapshot | null {
  try {
    return storedPreviewSnapshot(window.localStorage);
  } catch {
    return null;
  }
}
