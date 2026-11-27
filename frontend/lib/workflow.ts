import {
  previewClassrooms,
  previewParents,
  SAMPLE_TEXT,
  SAMPLE_TITLE,
} from "./demo-data.ts";
import type {
  Draft,
  LocalAnnouncement,
  Preferences,
  Review,
  Workspace,
} from "./types";

export const STORAGE_KEY = "audire:phase2:workspace";
export const MAX_CHARACTERS = 5000;
export const defaultPreferences: Preferences = {
  language: "en",
  compact: false,
  reduceMotion: false,
};
export function emptyDraft(language: Draft["language"] = "en"): Draft {
  return {
    title: "",
    text: "",
    classroomIds: ["grade-1"],
    audience: "all",
    recipientIds: [],
    priority: "standard",
    language,
    revision: 1,
    savedAt: null,
  };
}
export function emptyWorkspace(): Workspace {
  return {
    version: 2,
    draft: emptyDraft(),
    review: null,
    history: [],
    preferences: { ...defaultPreferences },
  };
}
export function recipients(draft: Draft) {
  return previewParents.filter(
    (parent) =>
      draft.classroomIds.includes(parent.classroomId) &&
      (draft.audience === "all" || draft.recipientIds.includes(parent.id)),
  );
}
export function validateDraft(draft: Draft): string[] {
  const errors: string[] = [];
  if (!draft.title.trim()) errors.push("Add an announcement title.");
  if (!draft.text.trim()) errors.push("Write or dictate your announcement.");
  if (draft.title.length > 120)
    errors.push("Keep the title within 120 characters.");
  if (draft.text.length > MAX_CHARACTERS)
    errors.push("Keep the announcement within 5,000 characters.");
  if (!draft.classroomIds.length) errors.push("Select at least one classroom.");
  if (!recipients(draft).length) errors.push("Select at least one recipient.");
  return errors;
}
export function editDraft(
  workspace: Workspace,
  patch: Partial<Omit<Draft, "revision" | "savedAt">>,
): Workspace {
  const draft = {
    ...workspace.draft,
    ...patch,
    revision: workspace.draft.revision + 1,
    savedAt: null,
  };
  draft.recipientIds = draft.recipientIds.filter((id) =>
    previewParents.some(
      (parent) =>
        parent.id === id && draft.classroomIds.includes(parent.classroomId),
    ),
  );
  return { ...workspace, draft, review: null };
}
export function loadSample(workspace: Workspace): Workspace {
  return editDraft(workspace, {
    title: SAMPLE_TITLE,
    text: SAMPLE_TEXT,
    classroomIds: ["grade-1"],
    audience: "all",
    recipientIds: [],
    priority: "standard",
    language: "en",
  });
}
export function createReview(draft: Draft): Review {
  const sample = draft.text.trim() === SAMPLE_TEXT && draft.language === "en";
  return {
    revision: draft.revision,
    mode: sample ? "sample" : "manual",
    event: sample ? "Parent–teacher meeting" : "",
    date: sample ? "2026-11-30" : "",
    time: sample ? "10:00" : "",
    location: sample ? "Room 101" : "",
    numbers: sample
      ? "30 November 2026 · 10:00 AM · Room 101 · 30 minutes"
      : "",
    checks: {
      details: false,
      numbers: false,
      audience: false,
      language: false,
    },
    approvedAt: null,
  };
}
export function reviewIsSample(draft: Draft, review: Review): boolean {
  return (
    review.mode === "sample" &&
    draft.text.trim() === SAMPLE_TEXT &&
    draft.language === "en"
  );
}
export function absoluteEventTime(date: string, time: string): string | null {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)
  )
    return null;
  const parsed = new Date(`${date}T${time}:00+05:30`);
  const calendar = new Date(`${date}T00:00:00Z`);
  if (
    Number.isNaN(parsed.valueOf()) ||
    Number.isNaN(calendar.valueOf()) ||
    calendar.toISOString().slice(0, 10) !== date
  )
    return null;
  return (
    new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      dateStyle: "full",
      timeStyle: "short",
    }).format(parsed) + " IST"
  );
}
export function canApprove(draft: Draft, review: Review | null): boolean {
  return (
    !!review &&
    review.revision === draft.revision &&
    !validateDraft(draft).length &&
    !!review.event.trim() &&
    !!review.location.trim() &&
    !!review.numbers.trim() &&
    !!absoluteEventTime(review.date, review.time) &&
    Object.values(review.checks).every(Boolean)
  );
}
export function approve(
  workspace: Workspace,
  id: string,
  now: string,
): Workspace {
  if (!canApprove(workspace.draft, workspace.review))
    throw new Error("Review all required information before approving.");
  const { draft } = workspace;
  const record: LocalAnnouncement = {
    id,
    title: draft.title.trim(),
    text: draft.text,
    classroomIds: [...draft.classroomIds],
    recipientCount: recipients(draft).length,
    language: draft.language,
    revision: draft.revision,
    approvedAt: now,
  };
  return {
    ...workspace,
    review: { ...workspace.review!, approvedAt: now },
    history: [record, ...workspace.history].slice(0, 50),
  };
}

const object = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const stringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");
const knownClassrooms = (value: unknown): value is string[] =>
  stringArray(value) &&
  value.every((id) => previewClassrooms.some((room) => room.id === id));
const language = (value: unknown) =>
  value === "en" || value === "hi" || value === "kn";
const dateOrNull = (value: unknown) =>
  value === null ||
  (typeof value === "string" && !Number.isNaN(Date.parse(value)));

// Browser storage is untrusted and may come from an older version or interrupted write.
export function restoreWorkspace(raw: string | null): Workspace {
  if (!raw) return emptyWorkspace();
  const value: unknown = JSON.parse(raw);
  if (
    !object(value) ||
    value.version !== 2 ||
    !object(value.draft) ||
    !object(value.preferences) ||
    !Array.isArray(value.history)
  )
    throw new Error("Saved demo data has an unsupported format.");
  const d = value.draft,
    p = value.preferences;
  if (
    typeof d.title !== "string" ||
    typeof d.text !== "string" ||
    d.title.length > 120 ||
    d.text.length > MAX_CHARACTERS ||
    !knownClassrooms(d.classroomIds) ||
    !stringArray(d.recipientIds) ||
    !d.recipientIds.every((id) =>
      previewParents.some((parent) => parent.id === id),
    ) ||
    !["all", "selected"].includes(String(d.audience)) ||
    !["standard", "important", "urgent"].includes(String(d.priority)) ||
    !language(d.language) ||
    !Number.isSafeInteger(d.revision) ||
    Number(d.revision) < 1 ||
    !dateOrNull(d.savedAt) ||
    !language(p.language) ||
    typeof p.compact !== "boolean" ||
    typeof p.reduceMotion !== "boolean"
  )
    throw new Error("Saved demo data is invalid.");
  if (
    value.history.length > 50 ||
    !value.history.every(
      (item) =>
        object(item) &&
        typeof item.id === "string" &&
        typeof item.title === "string" &&
        typeof item.text === "string" &&
        knownClassrooms(item.classroomIds) &&
        language(item.language) &&
        Number.isSafeInteger(item.revision) &&
        Number(item.revision) >= 1 &&
        Number.isSafeInteger(item.recipientCount) &&
        Number(item.recipientCount) >= 0 &&
        Number(item.recipientCount) <= 30 &&
        typeof item.approvedAt === "string" &&
        dateOrNull(item.approvedAt),
    )
  )
    throw new Error("Saved demo history is invalid.");
  if (value.review !== null) {
    const r = value.review;
    if (
      !object(r) ||
      r.revision !== d.revision ||
      !["sample", "manual"].includes(String(r.mode)) ||
      !["event", "date", "time", "location", "numbers"].every(
        (key) => typeof r[key] === "string",
      ) ||
      !object(r.checks) ||
      !["details", "numbers", "audience", "language"].every(
        (key) =>
          typeof (r.checks as Record<string, unknown>)[key] === "boolean",
      ) ||
      !dateOrNull(r.approvedAt)
    )
      throw new Error("Saved demo verification is invalid.");
  }
  const restored = value as unknown as Workspace;
  // Local storage never supplies a trusted approval. Reconfirm after every browser reload.
  return {
    ...restored,
    review: restored.review
      ? {
          ...restored.review,
          checks: {
            details: false,
            numbers: false,
            audience: false,
            language: false,
          },
          approvedAt: null,
        }
      : null,
  };
}

/** Current server rosters, not the retired Phase 2 fixture directory, determine eligibility. */
export function eligibleRecipients(
  draft: Draft,
  parents: import("./api-types").ApiParent[],
  classrooms: import("./api-types").ApiClassroom[],
) {
  const active = new Set(
    classrooms.filter((room) => !room.isArchived).map((room) => room.id),
  );
  return parents.filter(
    (parent) =>
      parent.consent === "granted" &&
      parent.classroomIds.some(
        (id) => active.has(id) && draft.classroomIds.includes(id),
      ) &&
      (draft.audience === "all" || draft.recipientIds.includes(parent.id)),
  );
}
export function validatePersistentDraft(
  draft: Draft,
  parents: import("./api-types").ApiParent[],
  classrooms: import("./api-types").ApiClassroom[],
): string[] {
  const errors: string[] = [];
  if (!draft.title.trim()) errors.push("Add an announcement title.");
  if (!draft.text.trim()) errors.push("Write or dictate your announcement.");
  if (draft.title.length > 120)
    errors.push("Keep the title within 120 characters.");
  if (draft.text.length > MAX_CHARACTERS)
    errors.push("Keep the announcement within 5,000 characters.");
  if (!draft.classroomIds.length) errors.push("Select at least one classroom.");
  if (
    draft.classroomIds.some(
      (id) => !classrooms.some((room) => room.id === id && !room.isArchived),
    )
  )
    errors.push(
      "Choose active classrooms. An archived classroom cannot receive new announcements.",
    );
  if (!eligibleRecipients(draft, parents, classrooms).length)
    errors.push("Select at least one enrolled parent with granted consent.");
  return errors;
}
