import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  initialPreview,
  handlePreview,
  previewSnapshot,
} from "../lib/preview/engine.ts";
import { previewRequest } from "../lib/preview/storage.ts";
import { PREVIEW_STORAGE_KEY } from "../lib/preview/config.ts";
import { SAMPLE_TEXT, sampleTranslations } from "../lib/demo-data.ts";
const now = "2026-11-29T05:00:00.000Z",
  later = "2026-11-29T05:00:05.000Z";
const call = (s, path, method = "GET", body = {}, at = now) =>
  handlePreview(s, path, method, body, at);
function sample() {
  const s = initialPreview();
  const { id } = call(s, "/demo/workflow", "POST");
  return { s, id };
}
function processed() {
  const { s, id } = sample();
  call(s, `/announcements/${id}/process`, "POST", { revision: 1 });
  return { s, id };
}
function reviewed() {
  const { s, id } = processed();
  for (const language of ["en", "hi", "kn"]) {
    const v = call(s, `/announcements/${id}/translations`).versions.find(
      (v) => v.language === language,
    );
    call(s, `/announcements/${id}/translations/${language}`, "PUT", {
      revision: 1,
      version: v.version,
      text: v.text,
      reviewed: true,
    });
  }
  const a = s.announcements[0];
  const review = {
    ...a.review,
    checks: { details: true, numbers: true, audience: true, language: true },
  };
  return { s, id, review };
}
function dispatched() {
  const { s, id, review } = reviewed();
  call(s, `/announcements/${id}/approve`, "POST", { revision: 1, review });
  call(s, `/announcements/${id}/dispatch`, "POST", {
    revision: 1,
    mode: "simulation",
  });
  call(s, "/deliveries", "GET", {}, later);
  return { s, id };
}
function event(
  s,
  d,
  action,
  eventId = crypto.randomUUID(),
  sequence = d.attempt.sequence,
) {
  return call(
    s,
    `/deliveries/${d.id}/events`,
    "POST",
    { action, eventId, attemptId: d.attempt.id, expectedSequence: sequence },
    later,
  );
}
const roundTrip = (s) => JSON.parse(JSON.stringify(s));
test("preview starts with 30 fictional null-phone parents and no fabricated activity", () => {
  const s = initialPreview();
  assert.equal(s.parents.length, 30);
  assert(
    s.parents.every(
      (p) => p.phone === null && p.contactReference.startsWith("demo:"),
    ),
  );
  assert.equal(previewSnapshot(s).summary.deliveries, 0);
  const a = call(s, "/communication-analytics?mode=simulation");
  assert.equal(a.acknowledgementRate, null);
  assert.equal(a.answerRate, null);
});
test("guided sample resumes a draft without overwriting edits or approving", () => {
  const { s, id } = sample();
  assert.equal(call(s, "/demo/workflow", "POST").id, id);
  assert.equal(s.announcements[0].status, "draft");
  s.announcements[0].text = "Teacher edit";
  const next = call(s, "/demo/workflow", "POST");
  assert.notEqual(next.id, id);
  assert.equal(s.announcements[1].text, "Teacher edit");
});
test("classroom and parent creation, editing and archive persist across serialization", () => {
  let s = initialPreview();
  const c = call(s, "/classrooms", "POST", {
    name: "Grade 4",
    academicYear: "2026-27",
    room: "104",
  });
  call(s, `/classrooms/${c.id}`, "PATCH", { room: "105" });
  const p = call(s, "/parents", "POST", {
    name: "Fictional New Parent",
    studentName: "Fictional Child",
    language: "kn",
    consent: "granted",
    consentSource: "Fictional preview confirmation",
    classroomIds: [c.id],
  });
  s = roundTrip(s);
  assert.equal(call(s, `/classrooms/${c.id}`).room, "105");
  assert.equal(call(s, `/parents?classroomId=${c.id}`)[0].id, p.id);
  call(s, `/classrooms/${c.id}/archive`, "POST");
  assert.equal(s.classrooms.at(-1).isArchived, true);
});
test("consent filtering excludes revoked, unknown and archived classrooms", () => {
  const { s, id } = sample();
  const a = s.announcements[0];
  a.audience = "all";
  s.parents[0].consent = "revoked";
  assert.equal(
    call(s, `/delivery-summary?announcementId=${id}`).eligibleRecipients,
    8,
  );
  s.classrooms[0].isArchived = true;
  assert.equal(
    call(s, `/delivery-summary?announcementId=${id}`).eligibleRecipients,
    0,
  );
});
test("draft persists and stale edits are rejected", () => {
  let { s, id } = sample();
  call(s, `/announcements/${id}`, "PATCH", {
    revision: 1,
    title: "Saved local draft",
  });
  s = roundTrip(s);
  assert.equal(call(s, `/announcements/${id}`).title, "Saved local draft");
  assert.throws(
    () =>
      call(s, `/announcements/${id}`, "PATCH", { revision: 1, title: "stale" }),
    /revision changed/,
  );
});
test("malformed drafts and unsupported language are rejected", () => {
  const { s, id } = sample();
  assert.throws(
    () => call(s, `/announcements/${id}`, "PATCH", { revision: 1, text: "" }),
    /announcement text/,
  );
  assert.throws(
    () =>
      call(s, "/parents", "POST", {
        name: "A",
        studentName: "B",
        language: "fr",
        consent: "unknown",
        classroomIds: ["grade-1"],
      }),
    /supported language/,
  );
});
test("exact sample uses labelled hints; arbitrary text gets unknowns and manual translation", () => {
  const { s, id } = processed();
  assert.equal(s.announcements[0].processingData.provider, "preview");
  call(s, `/announcements/${id}`, "PATCH", {
    revision: 1,
    text: "Bring books tomorrow.",
  });
  call(s, `/announcements/${id}/process`, "POST", { revision: 2 });
  assert.equal(s.announcements[0].review.date, "");
  const prep = call(s, `/announcements/${id}/translations`);
  assert.equal(prep.versions.find((v) => v.language === "hi").text, null);
  assert(prep.versions.every((v) => !v.audioUrl));
});
test("invalid and conflicting sample dates block approval", () => {
  const { s, id, review } = reviewed();
  for (const [date, time] of [
    ["2026-02-30", "10:00"],
    ["2026-11-30", "11:00"],
  ])
    assert.throws(
      () =>
        call(s, `/announcements/${id}/approve`, "POST", {
          revision: 1,
          review: { ...review, date, time },
        }),
      /valid|Complete|Correct/,
    );
});
test("teacher checks, current review and language confirmation are required", () => {
  const { s, id } = processed();
  assert.throws(
    () =>
      call(s, `/announcements/${id}/approve`, "POST", {
        revision: 1,
        review: s.announcements[0].review,
      }),
    /Complete/,
  );
  const review = {
    ...s.announcements[0].review,
    checks: { details: true, numbers: true, audience: true, language: true },
  };
  assert.throws(
    () =>
      call(s, `/announcements/${id}/approve`, "POST", { revision: 1, review }),
    /every required language/,
  );
});
test("translation changes invalidate reviewed audio and block critical missing digits", () => {
  const { s, id, review } = reviewed();
  const prep = call(s, `/announcements/${id}/translations`),
    v = prep.versions.find((v) => v.language === "hi");
  call(s, `/announcements/${id}/translations/hi`, "PUT", {
    revision: 1,
    version: v.version,
    text: "बदला हुआ पाठ",
    reviewed: false,
  });
  assert.equal(v.audioUrl, null);
  assert.equal(v.reviewedAt, null);
  assert.equal(v.backTranslation, null);
  assert.throws(
    () =>
      call(s, `/announcements/${id}/approve`, "POST", { revision: 1, review }),
    /every required language/,
  );
  assert.throws(
    () =>
      call(s, `/announcements/${id}/translations/hi`, "PUT", {
        revision: 1,
        version: v.version,
        text: v.text,
        reviewed: true,
      }),
    /critical numbers/,
  );
});
test("approved source edits clear review and derived versions", () => {
  const { s, id, review } = reviewed();
  call(s, `/announcements/${id}/approve`, "POST", { revision: 1, review });
  call(s, `/announcements/${id}`, "PATCH", {
    revision: 1,
    title: "Updated title",
  });
  assert.equal(s.announcements[0].review, null);
  assert.equal(s.announcements[0].status, "draft");
  assert.equal(s.languages[id], undefined);
  assert.throws(
    () =>
      call(s, `/announcements/${id}/dispatch`, "POST", {
        revision: 2,
        mode: "simulation",
      }),
    /Approve/,
  );
});
test("dispatch enforces consent and idempotency and cannot enable live calls", () => {
  const { s, id, review } = reviewed();
  call(s, `/announcements/${id}/approve`, "POST", { revision: 1, review });
  s.parents[0].consent = "revoked";
  assert.throws(
    () =>
      call(s, `/announcements/${id}/dispatch`, "POST", {
        revision: 1,
        mode: "live",
      }),
    /Real calling/,
  );
  assert.equal(
    call(s, `/announcements/${id}/dispatch`, "POST", {
      revision: 1,
      mode: "simulation",
    }).created,
    2,
  );
  assert.equal(
    call(s, `/announcements/${id}/dispatch`, "POST", {
      revision: 1,
      mode: "simulation",
    }).created,
    0,
  );
});
test("answer and repeat do not acknowledge; explicit response persists and cannot downgrade", () => {
  let { s } = dispatched();
  let d = s.deliveries[0];
  event(s, d, "answer");
  assert.equal(d.response, "awaiting");
  event(s, d, "repeat");
  assert.equal(d.attempt.repeatCount, 1);
  assert.equal(d.response, "awaiting");
  s = roundTrip(s);
  d = s.deliveries[0];
  event(s, d, "acknowledge");
  assert.equal(d.response, "acknowledged");
  assert.equal(d.attempts[0].answeredAt, later);
  assert.equal(event(s, d, "fail").ignored, true);
  assert.equal(d.response, "acknowledged");
});
test("callback and no answer are separate from acknowledgement and update analytics", () => {
  const { s, id } = dispatched();
  event(s, s.deliveries[0], "answer");
  event(s, s.deliveries[0], "acknowledge");
  event(s, s.deliveries[1], "answer");
  event(s, s.deliveries[1], "callback");
  event(s, s.deliveries[2], "no_answer");
  const a = call(
    s,
    `/communication-analytics?mode=simulation&announcementId=${id}`,
  );
  assert.equal(a.uniqueAcknowledged, 1);
  assert.equal(a.acknowledgementRate, 33.3);
  assert.equal(a.answerRate, 66.7);
  assert.equal(a.summary.callbackRequests, 1);
  assert.equal(a.summary.unanswered, 1);
  assert.equal(a.unresolvedRecipients, 2);
  assert.equal(s.announcements[0].status, "completed");
  assert.equal(call(s, "/communication-analytics?mode=live").summary.total, 0);
});
test("deduplicated and stale events do not mutate call sequence", () => {
  const { s } = dispatched(),
    d = s.deliveries[0],
    eventId = crypto.randomUUID();
  event(s, d, "answer", eventId, 0);
  assert.equal(event(s, d, "answer", eventId, 0).deduplicated, true);
  assert.equal(event(s, d, "repeat", crypto.randomUUID(), 0).ignored, true);
  assert.equal(d.attempt.sequence, 1);
  assert.equal(d.events.length, 2);
});
test("ending without acknowledgement, declines and bounded retries remain explicit", () => {
  const { s } = dispatched(),
    d = s.deliveries[0];
  event(s, d, "answer");
  event(s, d, "end");
  assert.equal(d.response, "awaiting");
  assert.equal(d.answeredBefore, true);
  const declined = s.deliveries[1];
  event(s, declined, "decline");
  assert.equal(declined.call, "unanswered");
  call(s, `/deliveries/${declined.id}/retry`, "POST");
  call(s, "/deliveries", "GET", {}, "2026-11-29T05:00:10.000Z");
  assert.equal(declined.attempt.number, 2);
});
test("storage failures never claim a save or silently reset corrupt records", () => {
  const bad = {
    getItem: () => "{bad",
    setItem: () => assert.fail("must not overwrite corrupt data"),
  };
  assert.throws(() => previewRequest(bad, "/classrooms"), /unreadable/);
  const full = {
    getItem: () => null,
    setItem: () => {
      throw new Error("quota");
    },
  };
  assert.throws(
    () =>
      previewRequest(full, "/demo/workflow", { method: "POST", body: "{}" }),
    /could not be saved/,
  );
  let raw = null;
  const good = {
    getItem: () => raw,
    setItem: (key, value) => {
      assert.equal(key, PREVIEW_STORAGE_KEY);
      raw = value;
    },
  };
  const a = previewRequest(good, "/demo/workflow", {
    method: "POST",
    body: "{}",
  });
  assert.equal(
    previewRequest(good, `/announcements/${a.id}`).text,
    SAMPLE_TEXT,
  );
});
test("all bundled sample audio duration metadata and transcripts match the source assets", () => {
  const { s, id } = processed();
  const manifest = JSON.parse(
    readFileSync(
      new URL("../../backend/assets/demo-audio/manifest.json", import.meta.url),
    ),
  );
  for (const v of call(s, `/announcements/${id}/translations`).versions) {
    assert.equal(v.text, sampleTranslations[v.language].text);
    assert.equal(
      v.audioDuration,
      manifest["parent-meeting-2026"][v.language].durationSeconds,
    );
    const source = readFileSync(
      new URL(
        `../../backend/assets/demo-audio/meeting-${v.language}.wav`,
        import.meta.url,
      ),
    );
    const bundled = readFileSync(
      new URL(
        `../public/preview-audio/meeting-${v.language}.wav`,
        import.meta.url,
      ),
    );
    assert(source.equals(bundled));
  }
});

test("analytics preserves delivery denominators and overlapping unresolved people across notices", () => {
  const { s, id } = dispatched();
  event(s, s.deliveries[0], "answer");
  event(s, s.deliveries[0], "acknowledge");
  const duplicate = structuredClone(s.deliveries[0]);
  duplicate.id = crypto.randomUUID();
  duplicate.response = "awaiting";
  duplicate.acknowledgedAt = null;
  s.deliveries.push(duplicate);
  const result = call(s, "/communication-analytics?mode=simulation");
  assert.equal(result.uniqueAcknowledged, 1);
  assert.equal(result.acknowledgementRate, 25);
  assert.equal(result.unresolvedRecipients, 3);
  assert.equal(
    call(s, "/communication-analytics?mode=live").summary.eligibleRecipients,
    0,
  );
  assert.equal(
    call(s, `/delivery-summary?mode=live&announcementId=${id}`)
      .eligibleRecipients,
    0,
  );
});
