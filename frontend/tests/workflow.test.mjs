import test from "node:test";
import assert from "node:assert/strict";
import { SAMPLE_TEXT, previewDeliveries } from "../lib/demo-data.ts";
import {
  absoluteEventTime,
  approve,
  canApprove,
  createReview,
  editDraft,
  eligibleRecipients,
  validatePersistentDraft,
  emptyDraft,
  emptyWorkspace,
  loadSample,
  recipients,
  restoreWorkspace,
  reviewIsSample,
  validateDraft,
} from "../lib/workflow.ts";

function reviewed() {
  const state = loadSample(emptyWorkspace());
  state.review = createReview(state.draft);
  state.review.checks = {
    details: true,
    numbers: true,
    audience: true,
    language: true,
  };
  return state;
}

test("new drafts honor the requested default language", () => {
  assert.equal(emptyDraft("kn").language, "kn");
  assert.equal(emptyWorkspace().review, null);
});
test("empty or audience-less drafts cannot process", () => {
  assert.equal(validateDraft(emptyDraft()).length, 2);
  const state = loadSample(emptyWorkspace());
  assert.deepEqual(validateDraft(state.draft), []);
  assert.ok(
    validateDraft({ ...state.draft, classroomIds: [] }).includes(
      "Select at least one classroom.",
    ),
  );
  assert.ok(
    validateDraft({ ...state.draft, audience: "selected" }).includes(
      "Select at least one recipient.",
    ),
  );
  assert.ok(validateDraft({ ...state.draft, text: "x".repeat(5001) }).length);
});
test("audience selection is restricted to selected classrooms", () => {
  const draft = {
    ...emptyDraft(),
    audience: "selected",
    recipientIds: ["demo:parent-001", "demo:parent-011"],
  };
  assert.deepEqual(
    recipients(draft).map((parent) => parent.id),
    ["demo:parent-001"],
  );
  const state = editDraft(
    { ...emptyWorkspace(), draft },
    { classroomIds: ["grade-2"] },
  );
  assert.deepEqual(state.draft.recipientIds, ["demo:parent-011"]);
});
test("every message or audience edit invalidates verification and approval", () => {
  const state = reviewed();
  for (const patch of [
    { text: "Changed" },
    { priority: "urgent" },
    { language: "hi" },
    { classroomIds: ["grade-2"] },
    { recipientIds: ["demo:parent-001"] },
  ]) {
    const updated = editDraft(state, patch);
    assert.equal(updated.review, null);
    assert.equal(updated.draft.revision, state.draft.revision + 1);
    assert.equal(updated.draft.savedAt, null);
  }
});
test("only the unchanged English sample supplies authored preview details", () => {
  const state = loadSample(emptyWorkspace());
  assert.equal(createReview(state.draft).mode, "sample");
  const custom = { ...state.draft, text: SAMPLE_TEXT + " Changed." };
  assert.equal(createReview(custom).mode, "manual");
  assert.equal(createReview(custom).event, "");
  assert.equal(createReview({ ...state.draft, language: "kn" }).mode, "manual");
  assert.equal(reviewIsSample(custom, createReview(state.draft)), false);
});
test("approval requires complete dates, details, checks and current revision", () => {
  const state = reviewed();
  assert.equal(canApprove(state.draft, state.review), true);
  assert.equal(canApprove(state.draft, null), false);
  for (const patch of [
    { date: "2026-02-30" },
    { time: "25:00" },
    { event: "" },
    { location: "" },
    { numbers: "" },
    { revision: 0 },
    { checks: { ...state.review.checks, audience: false } },
  ]) {
    assert.equal(canApprove(state.draft, { ...state.review, ...patch }), false);
  }
});
test("absolute dates are validated and rendered in school IST, not browser timezone", () => {
  assert.equal(
    absoluteEventTime("2026-11-30", "10:00"),
    "Monday, 30 November 2026 at 10:00 am IST",
  );
  assert.equal(absoluteEventTime("tomorrow", "10:00"), null);
  assert.equal(absoluteEventTime("2026-02-29", "10:00"), null);
});
test("approving stores a local copy without mutating the draft or backend", () => {
  const state = reviewed();
  const now = "2026-11-27T10:00:00Z";
  const result = approve(state, "local-test", now);
  assert.equal(result.history[0].recipientCount, 10);
  assert.equal(result.history[0].approvedAt, now);
  assert.equal(result.review.approvedAt, now);
  assert.equal(state.history.length, 0);
  assert.equal(result.draft.text, SAMPLE_TEXT);
  assert.throws(() => approve(emptyWorkspace(), "invalid", now));
});
test("restoration keeps drafts and history but requires renewed review checks", () => {
  const saved = approve(reviewed(), "saved-copy", "2026-11-27T10:00:00Z");
  const restored = restoreWorkspace(JSON.stringify(saved));
  assert.equal(restored.draft.text, SAMPLE_TEXT);
  assert.equal(restored.history.length, 1);
  assert.equal(restored.review.approvedAt, null);
  assert.equal(canApprove(restored.draft, restored.review), false);
  assert.deepEqual(restoreWorkspace(null), emptyWorkspace());
});
test("invalid, old or tampered browser data is rejected safely", () => {
  for (const raw of [
    "{broken",
    "null",
    JSON.stringify({ version: 1 }),
    JSON.stringify({
      ...emptyWorkspace(),
      draft: { ...emptyDraft(), classroomIds: ["unknown-class"] },
    }),
    JSON.stringify({ ...emptyWorkspace(), preferences: { compact: "yes" } }),
    JSON.stringify({ ...emptyWorkspace(), history: [{}] }),
  ]) {
    assert.throws(() => restoreWorkspace(raw));
  }
});
test("delivery previews preserve answered without acknowledgement and all seven statuses", () => {
  assert.ok(
    previewDeliveries.some(
      (row) => row.call === "answered" && row.response === "awaiting",
    ),
  );
  assert.ok(
    previewDeliveries
      .filter((row) => row.response === "acknowledged")
      .every((row) => row.call === "answered"),
  );
  const statuses = previewDeliveries.map((row) =>
    row.response === "awaiting" ? row.call : row.response,
  );
  assert.equal(new Set(statuses).size, 7);
});

const currentRooms = [
  {
    id: "active-class",
    name: "Active",
    room: "",
    academicYear: "2026-27",
    isArchived: false,
  },
  {
    id: "archived-class",
    name: "Archived",
    room: "",
    academicYear: "2026-27",
    isArchived: true,
  },
];
const currentContacts = [
  {
    id: "allowed",
    consent: "granted",
    classroomIds: ["active-class", "archived-class"],
  },
  { id: "revoked", consent: "revoked", classroomIds: ["active-class"] },
  { id: "unknown", consent: "unknown", classroomIds: ["active-class"] },
  { id: "archived-only", consent: "granted", classroomIds: ["archived-class"] },
  { id: "unassigned", consent: "granted", classroomIds: [] },
];
test("current API rosters exclude opted-out, unknown, unassigned and archived-only contacts", () => {
  const draft = {
    ...emptyDraft(),
    classroomIds: ["active-class", "archived-class"],
  };
  assert.deepEqual(
    eligibleRecipients(draft, currentContacts, currentRooms).map((p) => p.id),
    ["allowed"],
  );
  assert.deepEqual(
    eligibleRecipients(
      { ...draft, audience: "selected", recipientIds: ["revoked", "unknown"] },
      currentContacts,
      currentRooms,
    ),
    [],
  );
});
test("persistent draft validation uses active API identifiers, not retired demo fixtures", () => {
  const draft = {
    ...emptyDraft(),
    title: "School meeting",
    text: "Please join our meeting.",
    classroomIds: ["active-class"],
  };
  assert.deepEqual(
    validatePersistentDraft(draft, currentContacts, currentRooms),
    [],
  );
  assert.ok(
    validatePersistentDraft(
      { ...draft, classroomIds: ["grade-1"] },
      currentContacts,
      currentRooms,
    ).length,
  );
  assert.ok(
    validatePersistentDraft(
      { ...draft, classroomIds: ["archived-class"] },
      currentContacts,
      currentRooms,
    ).length,
  );
  assert.ok(
    validatePersistentDraft(
      draft,
      currentContacts.map((p) => ({ ...p, consent: "revoked" })),
      currentRooms,
    ).length,
  );
});
