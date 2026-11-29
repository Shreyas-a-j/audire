/** Isolated presentation model. No HTTP, secrets, providers or production authority. */
import {
  previewClassrooms,
  previewParents,
  SAMPLE_TEXT,
  SAMPLE_TITLE,
  sampleTranslations,
} from "../demo-data.ts";
import { absoluteEventTime, createReview, emptyDraft } from "../workflow.ts";
import { languagesReady } from "../language-types.ts";
import type { ApiAnnouncement, ApiClassroom, ApiParent } from "../api-types";
import type { Draft, Language, Review, Snapshot } from "../types";
import type { LanguagePreparation, LanguageVersion } from "../language-types";
import type {
  CallAction,
  DeliveryRecord,
  DeliverySummary,
} from "../delivery-types";
import type { ActivityMode, Analytics, Breakdown } from "../analytics";

export type PreviewState = {
  version: 1;
  classrooms: ApiClassroom[];
  parents: ApiParent[];
  announcements: ApiAnnouncement[];
  languages: Record<string, LanguagePreparation>;
  deliveries: (DeliveryRecord & {
    queuedAt: string;
    acknowledgedAt: string | null;
  })[];
};
export class PreviewError extends Error {}
const requireThat: (ok: unknown, message: string) => asserts ok = (
  ok,
  message,
) => {
  if (!ok) throw new PreviewError(message);
};
const id = () => crypto.randomUUID();
const codes: Language[] = ["en", "hi", "kn"];
const durations: Record<Language, number> = {
  en: 17.202,
  hi: 17.636,
  kn: 22.642,
};
const timestamp = () => new Date().toISOString();
export function initialPreview(): PreviewState {
  return {
    version: 1,
    classrooms: previewClassrooms.map(({ id, name, room }) => ({
      id,
      name,
      room,
      academicYear: "2026–27",
      isArchived: false,
    })),
    parents: previewParents.map((p) => ({
      id: p.id,
      name: p.name,
      studentName: p.student,
      language: p.language,
      consent: p.consent,
      consentSource:
        p.consent === "granted" ? "Fictional preview consent" : null,
      classroomIds: [p.classroomId],
      phone: null,
      contactReference: p.id,
    })),
    announcements: [],
    languages: {},
    deliveries: [],
  };
}
export function eligible(s: PreviewState, a: Draft): ApiParent[] {
  const active = new Set(
    s.classrooms.filter((c) => !c.isArchived).map((c) => c.id),
  );
  return s.parents.filter(
    (p) =>
      p.consent === "granted" &&
      p.classroomIds.some((c) => active.has(c) && a.classroomIds.includes(c)) &&
      (a.audience === "all" || a.recipientIds.includes(p.id)),
  );
}
function validateDraft(s: PreviewState, a: Draft) {
  requireThat(
    a.title?.trim() && a.title.length <= 120,
    "Enter a title of up to 120 characters.",
  );
  requireThat(
    a.text?.trim() && a.text.length <= 5000,
    "Enter announcement text of up to 5,000 characters.",
  );
  requireThat(
    codes.includes(a.language) &&
      ["standard", "important", "urgent"].includes(a.priority),
    "Choose a supported language and priority.",
  );
  requireThat(
    ["all", "selected"].includes(a.audience) &&
      a.classroomIds.length &&
      a.classroomIds.every((c) =>
        s.classrooms.some((r) => r.id === c && !r.isArchived),
      ),
    "Select active classrooms.",
  );
  requireThat(
    eligible(s, a).length,
    "Select at least one enrolled parent with granted consent.",
  );
}
function current(a: ApiAnnouncement, body: { revision?: unknown }) {
  requireThat(
    body.revision === a.revision,
    "This revision changed. Reopen the saved announcement before retrying.",
  );
}
function editable(a: ApiAnnouncement) {
  requireThat(
    !a.isArchived &&
      ["draft", "review_required", "approved", "failed"].includes(a.status),
    "This announcement is read-only. Duplicate it to create a new draft.",
  );
}
function checks(a: ApiAnnouncement, r: Review) {
  const valid = !!absoluteEventTime(r.date, r.time);
  const sample = a.language === "en" && a.text.trim() === SAMPLE_TEXT;
  return [
    {
      name: "Calendar and time",
      status: valid ? ("passed" as const) : ("failed" as const),
      message: valid
        ? "Valid absolute date and time in Asia/Kolkata."
        : "Enter a valid calendar date and time.",
      source: "deterministic" as const,
    },
    {
      name: "Sample reference",
      status: sample
        ? r.date === "2026-11-30" &&
          r.time === "10:00" &&
          r.location === "Room 101" &&
          ["30", "2026", "10", "00", "101"].every((n) =>
            new Set(r.numbers.match(/\d+/g) ?? []).has(n),
          )
          ? ("passed" as const)
          : ("failed" as const)
        : ("warning" as const),
      message: sample
        ? "Compare 30 November 2026, 10:00 AM, Room 101 and 30 minutes with the predefined sample. This is not AI extraction."
        : "Arbitrary text is manual-only in this preview. A teacher must check all facts against the original.",
      source: "deterministic" as const,
    },
  ];
}
function preparation(s: PreviewState, a: ApiAnnouncement): LanguagePreparation {
  let data = s.languages[a.id];
  const sample = a.text.trim() === SAMPLE_TEXT && a.language === "en";
  if (!data || data.revision !== a.revision) {
    data = {
      revision: a.revision,
      sourceLanguage: a.language,
      original: a.text,
      requiredLanguages: [],
      liveTranslationConfigured: false,
      liveSpeechConfigured: false,
      speechModel: "Browser preview · bundled samples only",
      versions: codes.map((language) => {
        const source = language === a.language;
        const v: LanguageVersion = {
          language,
          version: 1,
          text: source
            ? a.text
            : sample
              ? sampleTranslations[language].text
              : null,
          provider: source
            ? "source"
            : sample
              ? "authored_sample"
              : "manual_required",
          status: "review_required",
          backTranslation:
            sample && !source
              ? sampleTranslations[language].backTranslation
              : null,
          backTranslationProvider:
            sample && !source ? "authored_sample_reference" : null,
          checks: [],
          reviewedAt: null,
          approvedAt: null,
          audioUrl: null,
          audioProvider: null,
          audioDuration: null,
          audioSettings: null,
          error: null,
        };
        refreshLanguage(a, v);
        return v;
      }),
    };
    s.languages[a.id] = data;
  }
  data.requiredLanguages = codes.filter((code) =>
    eligible(s, a).some((p) => p.language === code),
  );
  return data;
}
function refreshLanguage(a: ApiAnnouncement, v: LanguageVersion) {
  const exact =
    a.text.trim() === SAMPLE_TEXT &&
    a.language === "en" &&
    v.text === sampleTranslations[v.language].text;
  const expected: string[] = a.text.match(/\d+/g) ?? [];
  const normalized = (v.text ?? "").replace(/[०-९೦-೯]/g, (ch) =>
    String(ch.charCodeAt(0) - (ch >= "೦" ? 0x0ce6 : 0x0966)),
  );
  const actual: string[] = normalized.match(/\d+/g) ?? [];
  const mismatch =
    expected.some((n) => !actual.includes(n)) ||
    actual.some((n) => !expected.includes(n));
  v.checks = [
    {
      name: "Critical digit comparison",
      status: !v.text ? "failed" : mismatch ? "failed" : "warning",
      message: exact
        ? "Predefined sample matches authored text. Digits match; fluent teacher review is still required."
        : "Limited digit-only comparison; dates, times, meaning and written-out numbers require fluent teacher review.",
      expected,
      actual,
    },
  ];
  v.audioUrl = exact ? `/preview-audio/meeting-${v.language}.wav` : null;
  v.audioProvider = exact ? "bundled_espeak_ng" : null;
  v.audioDuration = exact ? durations[v.language] : null;
  v.audioSettings = exact
    ? { model: "eSpeak NG", source: "CC0-1.0 prerecorded sample" }
    : null;
}
function complete(s: PreviewState, a: ApiAnnouncement) {
  const rows = s.deliveries.filter((d) => d.announcementId === a.id);
  if (
    rows.length &&
    rows.every((d) => d.attempt?.endedAt || d.call === "cancelled")
  )
    a.status = "completed";
}
function advance(s: PreviewState, now: string) {
  for (const d of s.deliveries) {
    if (d.call !== "pending") continue;
    if (Date.parse(now) - Date.parse(d.queuedAt) < 600) continue;
    const a = s.announcements.find((a) => a.id === d.announcementId);
    if (
      !a ||
      a.status !== "dispatching" ||
      !eligible(s, a).some((p) => p.id === d.parentId)
    ) {
      d.call = d.status = "cancelled";
      d.jobState = "cancelled";
      if (a) complete(s, a);
      continue;
    }
    const attempt = {
      id: id(),
      number: (d.attempts?.length ?? 0) + 1,
      state: "ringing",
      sequence: 0,
      repeatCount: 0,
      answeredAt: null,
      endedAt: null,
    };
    d.attempt = attempt;
    d.attempts = [...(d.attempts ?? []), attempt];
    d.call = d.status = "ringing";
    d.attemptedAt ??= now;
    d.jobState = "running";
    d.detail =
      "Browser-only simulated incoming call. No network call was made.";
  }
}
function summary(
  s: PreviewState,
  rows: DeliveryRecord[],
  announcementId?: string,
  mode: ActivityMode = "simulation",
): DeliverySummary {
  const acknowledged = rows.filter((d) => d.response === "acknowledged").length;
  return {
    eligibleRecipients:
      mode !== "simulation"
        ? 0
        : announcementId
          ? eligible(s, findAnnouncement(s, announcementId)).length
          : new Set(
              s.announcements
                .filter((a) => rows.some((d) => d.announcementId === a.id))
                .flatMap((a) => eligible(s, a).map((p) => p.id)),
            ).size,
    total: rows.length,
    answered: rows.filter((d) => d.answeredBefore).length,
    acknowledged,
    answeredUnacknowledged: rows.filter(
      (d) => d.answeredBefore && d.response !== "acknowledged",
    ).length,
    unanswered: rows.filter((d) => ["unanswered", "no_answer"].includes(d.call))
      .length,
    failed: rows.filter((d) => d.call === "failed").length,
    callbackRequests: rows.filter((d) => d.callbackRequested).length,
    pending: rows.filter((d) => !d.attempt?.endedAt && d.call !== "cancelled")
      .length,
    pendingFollowups: rows.filter(
      (d) => d.response !== "acknowledged" && d.call !== "cancelled",
    ).length,
  };
}
function analytics(
  s: PreviewState,
  mode: ActivityMode,
  announcementId?: string,
): Analytics {
  const rows = s.deliveries.filter(
    (d) =>
      d.mode === mode &&
      (!announcementId || d.announcementId === announcementId),
  );
  const unique = new Set(rows.map((d) => d.parentId)),
    acked = new Set(
      rows.filter((d) => d.response === "acknowledged").map((d) => d.parentId),
    );
  const attempts = rows.flatMap((d) => d.attempts ?? []),
    answered = attempts.filter((a) => !!a.answeredAt).length;
  const times = rows
    .filter((d) => d.acknowledgedAt && d.attemptedAt)
    .map(
      (d) =>
        (Date.parse(d.acknowledgedAt!) - Date.parse(d.attemptedAt!)) / 1000,
    )
    .filter((seconds) => Number.isFinite(seconds) && seconds >= 0);
  const group = (
    keys: { id: string; name: string }[],
    belongs: (d: DeliveryRecord, key: string) => boolean,
  ): Breakdown[] =>
    keys.flatMap((key) => {
      const selected = rows.filter((d) => belongs(d, key.id));
      if (!selected.length) return [];
      const acknowledged = selected.filter(
        (d) => d.response === "acknowledged",
      ).length;
      return [
        {
          ...key,
          deliveries: selected.length,
          acknowledged,
          rate: Math.round((1000 * acknowledged) / selected.length) / 10,
        },
      ];
    });
  return {
    mode,
    summary: summary(s, rows, announcementId, mode),
    uniqueRecipients: unique.size,
    uniqueAcknowledged: acked.size,
    unresolvedRecipients: new Set(
      rows.filter((d) => d.response !== "acknowledged").map((d) => d.parentId),
    ).size,
    acknowledgementRate: rows.length
      ? Math.round(
          (1000 * rows.filter((d) => d.response === "acknowledged").length) /
            rows.length,
        ) / 10
      : null,
    answeredAttempts: answered,
    startedAttempts: attempts.length,
    answerRate: attempts.length
      ? Math.round((1000 * answered) / attempts.length) / 10
      : null,
    meanAcknowledgementSeconds: times.length
      ? times.reduce((a, b) => a + b, 0) / times.length
      : null,
    timedAcknowledgements: times.length,
    classrooms: group(
      s.classrooms,
      (d, c) =>
        s.announcements.find((a) => a.id === d.announcementId)
          ?.classroomIds[0] === c,
    ),
    languages: group(
      codes.map((id) => ({
        id,
        name: { en: "English", hi: "Hindi", kn: "Kannada" }[id],
      })),
      (d, c) => d.language === c,
    ),
  };
}
function findAnnouncement(s: PreviewState, key: string): ApiAnnouncement {
  const a = s.announcements.find((a) => a.id === key);
  requireThat(
    a,
    "Preview announcement was not found. Start a sample or open history.",
  );
  return a;
}
function createAnnouncement(
  s: PreviewState,
  body: Partial<Draft>,
  now: string,
): ApiAnnouncement {
  requireThat(
    s.announcements.length < 100,
    "Preview limit reached (100 notices). Export anything needed, then reset the preview.",
  );
  const a: ApiAnnouncement = {
    ...emptyDraft(),
    ...body,
    id: id(),
    revision: 1,
    savedAt: now,
    status: "draft",
    isArchived: false,
    recipientCount: 0,
    review: null,
    processingData: null,
  };
  validateDraft(s, a);
  a.recipientCount = eligible(s, a).length;
  s.announcements.unshift(a);
  return a;
}
export function previewSnapshot(s: PreviewState): Snapshot {
  return {
    backend: false,
    database: false,
    checkedAt: timestamp(),
    summary: {
      demo_mode: true,
      school: {
        name: "AUDIRE browser preview school",
        timezone: "Asia/Kolkata",
      },
      teacher_name: "Demonstration teacher",
      classrooms: s.classrooms.filter((c) => !c.isArchived).length,
      parent_contacts: s.parents.length,
      announcements_count: s.announcements.length,
      deliveries: s.deliveries.length,
      answered_calls: s.deliveries.filter((d) => d.answeredBefore).length,
      acknowledged_deliveries: s.deliveries.filter(
        (d) => d.response === "acknowledged",
      ).length,
      language_preferences: Object.fromEntries(
        codes.map((c) => [c, s.parents.filter((p) => p.language === c).length]),
      ),
      announcements: s.announcements.slice(0, 5).map((a) => ({
        title: a.title,
        classroom:
          s.classrooms.find((c) => a.classroomIds.includes(c.id))?.name ??
          "Archived classroom",
        status: a.status,
      })),
    },
  };
}

/** Mutable transaction on a caller-owned clone; storage commits only on success. */
export function handlePreview(
  s: PreviewState,
  path: string,
  method = "GET",
  input: unknown = {},
  now = timestamp(),
): unknown {
  requireThat(
    path.startsWith("/") && !path.startsWith("//"),
    "Invalid preview path.",
  );
  requireThat(
    input !== null && typeof input === "object" && !Array.isArray(input),
    "Use an object request body.",
  );
  const body = input as Record<string, unknown>;
  const url = new URL(path, "https://browser-preview.invalid"),
    parts = url.pathname.split("/").filter(Boolean),
    query = url.searchParams;
  advance(s, now);
  if (
    parts[0] === "demo" &&
    parts[1] === "session" &&
    ["GET", "POST"].includes(method)
  )
    return {
      demo: true,
      teacher: { id: "preview-teacher", name: "Demonstration teacher" },
      school: { id: "preview-school", name: "AUDIRE browser preview school" },
    };
  if (parts[0] === "demo" && parts[1] === "workflow" && method === "POST") {
    let a = s.announcements.find(
      (a) => a.text === SAMPLE_TEXT && a.status === "draft" && !a.isArchived,
    );
    const resumed = !!a;
    if (!a) {
      const room = s.classrooms.find((c) => !c.isArchived);
      requireThat(room, "Create an active classroom first.");
      const candidates = s.parents.filter(
        (p) => p.consent === "granted" && p.classroomIds.includes(room.id),
      );
      a = createAnnouncement(
        s,
        {
          title: SAMPLE_TITLE,
          text: SAMPLE_TEXT,
          classroomIds: [room.id],
          audience: "selected",
          recipientIds: codes.flatMap(
            (c) => candidates.find((p) => p.language === c)?.id ?? [],
          ),
        },
        now,
      );
    }
    return { id: a.id, resumed };
  }
  if (parts[0] === "integration-status" && method === "GET")
    return [
      {
        id: "extraction",
        label: "Announcement processing",
        mode: "demo",
        detail:
          "Browser-only predefined sample hints; arbitrary text requires manual entry. No AI service.",
      },
      {
        id: "translation",
        label: "Translation",
        mode: "demo",
        detail:
          "Pre-translated English/Hindi/Kannada sample; manual editing for other notices. No live translation.",
      },
      {
        id: "speech",
        label: "Speech",
        mode: "demo",
        detail:
          "Bundled CC0 eSpeak NG sample WAVs. Compatible browser voices are separate optional previews.",
      },
      {
        id: "telephony",
        label: "Telephony",
        mode: "demo",
        detail:
          "Browser-only simulator. No worker, webhook, Twilio access or real calls.",
      },
    ];
  if (parts[0] === "classrooms") {
    if (parts.length === 1 && method === "GET")
      return s.classrooms.filter(
        (c) =>
          !query.get("search") ||
          c.name.toLowerCase().includes(query.get("search")!.toLowerCase()),
      );
    if (parts.length === 1 && method === "POST") {
      requireThat(
        s.classrooms.length < 30,
        "Preview supports up to 30 classrooms.",
      );
      const c: ApiClassroom = {
        id: id(),
        name: String(body.name ?? "").trim(),
        academicYear: String(body.academicYear ?? ""),
        room: String(body.room ?? ""),
        isArchived: false,
      };
      validateClassroom(s, c);
      s.classrooms.push(c);
      return c;
    }
    const c = s.classrooms.find((c) => c.id === parts[1]);
    requireThat(c, "Classroom not found.");
    if (parts[2] === "archive" && method === "POST") {
      c.isArchived = true;
      return c;
    }
    if (parts.length === 2 && method === "PATCH") {
      const candidate = {
        ...c,
        name: String(body.name ?? c.name).trim(),
        academicYear: String(body.academicYear ?? c.academicYear),
        room: String(body.room ?? c.room),
      };
      validateClassroom(s, candidate);
      Object.assign(c, candidate);
      return c;
    }
    if (parts.length === 2 && method === "GET") return c;
  }
  if (parts[0] === "parents") {
    if (parts.length === 1 && method === "GET")
      return s.parents.filter(
        (p) =>
          (!query.get("classroomId") ||
            p.classroomIds.includes(query.get("classroomId")!)) &&
          (!query.get("language") || p.language === query.get("language")) &&
          (!query.get("consent") || p.consent === query.get("consent")) &&
          (!query.get("search") ||
            `${p.name} ${p.studentName}`
              .toLowerCase()
              .includes(query.get("search")!.toLowerCase())),
      );
    if (
      (parts.length === 1 && method === "POST") ||
      (parts.length === 2 && method === "PATCH")
    ) {
      const old = parts[1]
        ? s.parents.find((p) => p.id === parts[1])
        : undefined;
      requireThat(!parts[1] || old, "Parent not found.");
      requireThat(
        old || s.parents.length < 100,
        "Preview supports up to 100 parents.",
      );
      const p = {
        ...old,
        ...body,
        id: old?.id ?? id(),
        phone: null,
      } as ApiParent;
      p.contactReference = old?.contactReference ?? `demo:preview-${p.id}`;
      requireThat(
        typeof p.name === "string" &&
          p.name.trim() &&
          p.name.length <= 120 &&
          typeof p.studentName === "string" &&
          p.studentName.trim() &&
          p.studentName.length <= 120,
        "Enter parent and student names (up to 120 characters).",
      );
      requireThat(
        codes.includes(p.language) &&
          ["unknown", "granted", "revoked"].includes(p.consent),
        "Choose a supported language and consent status.",
      );
      requireThat(
        p.consent !== "granted" ||
          (typeof p.consentSource === "string" && p.consentSource.trim()),
        "Record a source for granted consent.",
      );
      requireThat(
        Array.isArray(p.classroomIds) &&
          p.classroomIds.every((c) =>
            s.classrooms.some((r) => r.id === c && !r.isArchived),
          ),
        "Classroom assignments must use active classrooms.",
      );
      if (old) Object.assign(old, p);
      else s.parents.push(p);
      return p;
    }
  }
  if (parts[0] === "announcements") {
    if (parts.length === 1 && method === "GET") return s.announcements;
    if (parts.length === 1 && method === "POST")
      return createAnnouncement(s, body, now);
    const a = findAnnouncement(s, parts[1]);
    if (parts.length === 2 && method === "GET") return a;
    if (parts.length === 2 && method === "PATCH") {
      current(a, body);
      editable(a);
      const candidate = {
        ...a,
        ...body,
        id: a.id,
        revision: a.revision + 1,
        status: "draft" as const,
        review: null,
        processingData: null,
        savedAt: now,
      };
      validateDraft(s, candidate);
      candidate.recipientCount = eligible(s, candidate).length;
      Object.assign(a, candidate);
      delete s.languages[a.id];
      return a;
    }
    const operation = parts[2];
    if (operation === "duplicate" && method === "POST")
      return createAnnouncement(
        s,
        {
          title: `${a.title.slice(0, 110)} (copy)`,
          text: a.text,
          classroomIds: a.classroomIds,
          audience: a.audience,
          recipientIds: a.recipientIds,
          priority: a.priority,
          language: a.language,
        },
        now,
      );
    if (operation === "archive" && method === "POST") {
      requireThat(
        ["completed", "cancelled", "failed"].includes(a.status),
        "Complete or cancel the announcement before archiving.",
      );
      a.isArchived = true;
      return a;
    }
    if (operation === "cancel" && method === "POST") {
      current(a, body);
      requireThat(
        !a.isArchived && !["completed", "cancelled"].includes(a.status),
        "This announcement cannot be cancelled.",
      );
      a.status = "cancelled";
      for (const d of s.deliveries.filter(
        (d) => d.announcementId === a.id && !d.attempt?.endedAt,
      )) {
        d.call = d.status = "cancelled";
        d.jobState = "cancelled";
        if (d.attempt) {
          d.attempt.endedAt = now;
          d.attempt.state = "cancelled";
        }
      }
      return a;
    }
    if (operation === "process" && method === "POST") {
      current(a, body);
      requireThat(
        ["draft", "failed"].includes(a.status) && !a.isArchived,
        "Only a draft can be processed.",
      );
      validateDraft(s, a);
      a.review = createReview(a);
      a.status = "review_required";
      a.processingData = {
        provider: "preview",
        reference: a.savedAt ?? now,
        timezone: "Asia/Kolkata",
        fallbackReason:
          a.review.mode === "sample"
            ? "Predefined sample hints in a frontend-only preview. No AI extraction or backend parser ran."
            : "Frontend-only preview: arbitrary notices require manual details and translations. No AI processing occurred.",
        extracted: {
          missing:
            a.review.mode === "sample"
              ? []
              : ["event", "date", "time", "location", "numbers"],
          ambiguous: [],
        },
        checks: checks(a, a.review),
      };
      preparation(s, a);
      return a;
    }
    if (operation === "review" || operation === "approve") {
      requireThat(
        (operation === "review" && method === "PUT") ||
          (operation === "approve" && method === "POST"),
        "Unsupported review action.",
      );
      current(a, body);
      requireThat(
        a.status === "review_required" && !a.isArchived,
        "Process an unapproved draft before saving verification.",
      );
      const r = body.review as Review;
      requireThat(
        r &&
          r.revision === a.revision &&
          typeof r.event === "string" &&
          typeof r.date === "string" &&
          typeof r.time === "string" &&
          typeof r.location === "string" &&
          typeof r.numbers === "string" &&
          r.checks,
        "Invalid manual review.",
      );
      const sourceChecks = checks(a, r);
      if (operation === "approve") {
        validateDraft(s, a);
        requireThat(
          r.event.trim() &&
            r.location.trim() &&
            r.numbers.trim() &&
            absoluteEventTime(r.date, r.time) &&
            ["details", "numbers", "audience", "language"].every(
              (k) => r.checks[k as keyof Review["checks"]] === true,
            ),
          "Complete event details and all four teacher checks.",
        );
        requireThat(
          !sourceChecks.some((c) => c.status === "failed"),
          "Correct failed source checks before approval.",
        );
        const prep = preparation(s, a);
        requireThat(
          languagesReady(prep),
          "Review every required language before approval.",
        );
        r.approvedAt = now;
        a.status = "approved";
        for (const v of prep.versions)
          if (prep.requiredLanguages.includes(v.language)) v.approvedAt = now;
      } else r.approvedAt = null;
      a.review = r;
      if (a.processingData) a.processingData.checks = sourceChecks;
      return a;
    }
    if (operation === "translations") {
      const prep = preparation(s, a);
      if (parts.length === 3 && method === "GET") return prep;
      current(a, body);
      requireThat(
        a.status === "review_required" && !a.isArchived,
        "Only unapproved language versions can be changed.",
      );
      if (parts[3] === "prepare" && method === "POST") return prep;
      const v = prep.versions.find((v) => v.language === parts[3]);
      requireThat(v, "Unsupported language.");
      requireThat(
        body.version === v.version,
        "Language version changed. Reload it before saving.",
      );
      if (parts.length === 4 && method === "PUT") {
        requireThat(
          typeof body.text === "string" &&
            body.text.trim() &&
            body.text.length <= 5000,
          "Enter language text (up to 5,000 characters).",
        );
        requireThat(
          v.language !== a.language || body.text === a.text,
          "Edit the original announcement in the studio.",
        );
        if (body.text !== v.text) {
          v.text = body.text;
          v.provider = "manual";
          v.version++;
          v.backTranslation = null;
          v.backTranslationProvider = null;
          v.reviewedAt = null;
          v.approvedAt = null;
          refreshLanguage(a, v);
        }
        if (body.reviewed === true) {
          requireThat(
            !v.checks.some((c) => c.status === "failed"),
            "Correct missing critical numbers before confirming this language.",
          );
          v.reviewedAt = now;
          v.status = "reviewed";
        } else {
          v.reviewedAt = null;
          v.status = "review_required";
        }
        return prep;
      }
      if (parts[4] === "audio" && method === "POST") {
        refreshLanguage(a, v);
        requireThat(
          v.audioUrl,
          "Audio is bundled only for the exact demonstration sample. Live speech generation is unavailable in this frontend preview.",
        );
        v.reviewedAt = null;
        return prep;
      }
      throw new PreviewError(
        "Live translation, back-translation and speech providers are unavailable in this browser-only preview.",
      );
    }
    if (operation === "dispatch" && method === "POST") {
      current(a, body);
      requireThat(
        body.mode === "simulation",
        "Real calling is unavailable in the browser-only preview.",
      );
      requireThat(
        ["approved", "dispatching", "completed"].includes(a.status) &&
          a.review?.approvedAt &&
          a.review.revision === a.revision &&
          !a.isArchived,
        "Approve the current revision before simulated dispatch.",
      );
      const prep = preparation(s, a);
      requireThat(
        languagesReady(prep),
        "Required language reviews are missing.",
      );
      const parents = eligible(s, a);
      requireThat(parents.length, "No consented eligible recipients.");
      requireThat(
        parents.every((p) =>
          prep.versions.some(
            (v) => v.language === p.language && v.audioUrl && v.approvedAt,
          ),
        ),
        "Required reviewed sample audio is missing. Arbitrary notices cannot make preview calls.",
      );
      let created = 0;
      for (const p of parents) {
        if (
          s.deliveries.some(
            (d) => d.announcementId === a.id && d.parentId === p.id,
          )
        )
          continue;
        requireThat(
          s.deliveries.length < 500,
          "Preview delivery limit reached. Reset after exporting any required records.",
        );
        const v = prep.versions.find((v) => v.language === p.language)!;
        s.deliveries.push({
          id: id(),
          announcementId: a.id,
          revision: a.revision,
          parentId: p.id,
          parentName: p.name,
          language: p.language,
          mode: "simulation",
          call: "pending",
          response: "awaiting",
          status: "pending",
          callbackRequested: false,
          answeredBefore: false,
          attemptedAt: null,
          detail: "Browser-only simulated queue; no real call.",
          announcementTitle: a.title,
          attempt: null,
          jobState: "pending",
          nextAttemptAt: null,
          error: null,
          text: v.text,
          audioUrl: v.audioUrl,
          audioProvider: v.audioProvider,
          canRetry: false,
          attempts: [],
          events: [],
          queuedAt: now,
          acknowledgedAt: null,
        });
        created++;
      }
      if (created) a.status = "dispatching";
      return {
        created,
        deliveries: s.deliveries.filter((d) => d.announcementId === a.id),
      };
    }
  }
  if (parts[0] === "deliveries") {
    if (parts.length === 1 && method === "GET")
      return s.deliveries.filter(
        (d) =>
          (!query.get("announcementId") ||
            d.announcementId === query.get("announcementId")) &&
          (!query.get("mode") || d.mode === query.get("mode")),
      );
    const d = s.deliveries.find((d) => d.id === parts[1]);
    requireThat(d, "Preview delivery not found.");
    const a = findAnnouncement(s, d.announcementId);
    if (parts.length === 2 && method === "GET") return d;
    if (parts[2] === "retry" && method === "POST") {
      requireThat(
        d.canRetry &&
          d.response !== "acknowledged" &&
          (d.attempts?.length ?? 0) < 3,
        "This delivery cannot be retried.",
      );
      requireThat(
        eligible(s, a).some((p) => p.id === d.parentId) && a.review?.approvedAt,
        "Current consent or approval is missing.",
      );
      d.attempt = null;
      d.call = d.status = "pending";
      d.jobState = "pending";
      d.canRetry = false;
      d.queuedAt = now;
      a.status = "dispatching";
      return d;
    }
    if (parts[2] === "cancel" && method === "POST") {
      requireThat(
        !d.attempt?.endedAt && d.response !== "acknowledged",
        "This call has already ended.",
      );
      d.call = d.status = "cancelled";
      d.jobState = "cancelled";
      if (d.attempt) {
        d.attempt.endedAt = now;
        d.attempt.state = "cancelled";
      }
      complete(s, a);
      return d;
    }
    if (parts[2] === "events" && method === "POST") {
      requireThat(
        typeof body.eventId === "string" && body.eventId.length <= 100,
        "A bounded event ID is required.",
      );
      const existing = s.deliveries
        .flatMap((d) => d.events ?? [])
        .find((e) => e.id === body.eventId);
      if (existing)
        return {
          delivery: d,
          deduplicated: true,
          ignored: !existing.accepted,
          reason: existing.reason,
        };
      requireThat(
        (d.events?.length ?? 0) < 100,
        "Preview event limit reached.",
      );
      const attempt = d.attempt,
        action = body.action as CallAction;
      requireThat(
        [
          "answer",
          "decline",
          "acknowledge",
          "repeat",
          "callback",
          "end",
          "no_answer",
          "fail",
        ].includes(action),
        "Unsupported phone action.",
      );
      const incoming = ["ringing", "dialling"].includes(attempt?.state ?? "");
      const talking = attempt?.state === "answered";
      let reason: string | null = null;
      if (
        !attempt ||
        attempt.id !== body.attemptId ||
        attempt.sequence !== body.expectedSequence
      )
        reason = "Stale attempt or event sequence; reload the call.";
      else if (attempt.endedAt || d.response === "acknowledged")
        reason =
          "This call already ended; acknowledgement is never downgraded.";
      else if (
        a.status !== "dispatching" ||
        !a.review?.approvedAt ||
        !eligible(s, a).some((p) => p.id === d.parentId)
      )
        reason =
          "Current approval, enrollment or consent no longer permits this event.";
      else if (
        (["answer", "decline", "no_answer", "fail"].includes(action) &&
          !incoming) ||
        (["acknowledge", "repeat", "callback", "end"].includes(action) &&
          !talking)
      )
        reason = "The action is not available in this call state.";
      else if (action === "repeat" && attempt.repeatCount >= 10)
        reason = "Repeat limit reached for this attempt.";
      d.events ??= [];
      d.events.push({
        id: body.eventId,
        action,
        accepted: !reason,
        reason,
        createdAt: now,
      });
      if (reason)
        return { delivery: d, deduplicated: false, ignored: true, reason };
      attempt!.sequence++;
      if (action === "answer") {
        attempt!.state = "answered";
        attempt!.answeredAt = now;
        d.call = "answered";
        d.answeredBefore = true;
      } else if (action === "repeat") attempt!.repeatCount++;
      else {
        attempt!.endedAt = now;
        d.jobState = "completed";
        if (action === "acknowledge") {
          d.response = "acknowledged";
          d.acknowledgedAt = now;
        } else if (action === "callback") {
          d.response = "callback_requested";
          d.callbackRequested = true;
        } else if (["decline", "no_answer"].includes(action))
          d.call = "unanswered";
        else if (action === "fail") d.call = "failed";
        attempt!.state = d.call;
        d.canRetry =
          ["unanswered", "failed"].includes(d.call) &&
          (d.attempts?.length ?? 0) < 3;
      }
      if (d.attempts && attempt) {
        const index = d.attempts.findIndex((item) => item.id === attempt.id);
        if (index >= 0) d.attempts[index] = attempt;
      }
      d.status =
        d.response === "acknowledged"
          ? "acknowledged"
          : d.callbackRequested
            ? "callback_requested"
            : d.call;
      d.detail = `Browser preview event: ${action}. ${d.response === "acknowledged" ? "Explicit key 1 acknowledgement saved locally." : "Answering alone does not acknowledge."}`;
      complete(s, a);
      return { delivery: d, deduplicated: false, ignored: false, reason: null };
    }
  }
  if (parts[0] === "delivery-summary" && method === "GET")
    return summary(
      s,
      s.deliveries.filter(
        (d) =>
          (!query.get("announcementId") ||
            d.announcementId === query.get("announcementId")) &&
          (!query.get("mode") || d.mode === query.get("mode")),
      ),
      query.get("announcementId") ?? undefined,
      (query.get("mode") ?? "simulation") as ActivityMode,
    );
  if (parts[0] === "communication-analytics" && method === "GET")
    return analytics(
      s,
      (query.get("mode") ?? "simulation") as ActivityMode,
      query.get("announcementId") ?? undefined,
    );
  throw new PreviewError(
    "This action is unavailable in the browser-only preview.",
  );
}
function validateClassroom(s: PreviewState, c: ApiClassroom) {
  requireThat(
    c.name &&
      c.name.length <= 120 &&
      c.academicYear.trim() &&
      c.academicYear.length <= 30 &&
      c.room.length <= 120,
    "Enter a classroom name and academic year within the field limits.",
  );
  requireThat(
    !s.classrooms.some(
      (r) =>
        r.id !== c.id &&
        r.name.toLowerCase() === c.name.toLowerCase() &&
        r.academicYear === c.academicYear,
    ),
    "That classroom already exists for this academic year.",
  );
}
