"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { apiRequest } from "../lib/api-client";
import { SAMPLE_TEXT } from "../lib/demo-data";
import type { ApiAnnouncement, ApiDelivery } from "../lib/api-types";
import type { Language, Review } from "../lib/types";
import {
  Button,
  Dialog,
  Field,
  Input,
  Notice,
  Panel,
  Select,
} from "./ui/primitives";
import { EventInformation } from "./verification-parts";
import LanguagePreparationPanel from "./language-preparation";

type PilotState = {
  liveReady: boolean;
  providerConfigured: boolean;
  withinCallingHours: boolean;
  allowedCount: number;
  maxAttempts: number;
  classroomId: string;
  contacts: {
    name: string;
    phone: string;
    language: Language;
    consent: string;
  }[];
};
const send = (method: string, data: unknown) => ({
  method,
  body: JSON.stringify(data),
});
export default function Pilot() {
  const [state, setState] = useState<PilotState | null>(null);
  const [token, setToken] = useState("");
  const [phones, setPhones] = useState(["", "", "", ""]);
  const [langs, setLangs] = useState<Language[]>(["en", "hi", "kn", "en"]);
  const [consent, setConsent] = useState(false),
    [verified, setVerified] = useState(false);
  const [source, setSource] = useState("");
  const [records, setRecords] = useState<ApiAnnouncement[]>([]);
  const [record, setRecord] = useState<ApiAnnouncement | null>(null);
  const [title, setTitle] = useState("Four-phone pilot notice"),
    [text, setText] = useState("");
  const [review, setReview] = useState<Review | null>(null);
  const [deliveries, setDeliveries] = useState<ApiDelivery[]>([]);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [message, setMessage] = useState(""),
    [confirm, setConfirm] = useState(false);
  const [languagesReady, setLanguagesReady] = useState(false);
  const readiness = useCallback(
    (ready: boolean) => setLanguagesReady(ready),
    [],
  );
  const dirty = !!record && (text !== record.text || title !== record.title);
  function apply(row: ApiAnnouncement) {
    setRecord(row);
    setTitle(row.title);
    setText(row.text);
    setReview(row.review);
    setRecords((old) => [row, ...old.filter((item) => item.id !== row.id)]);
  }
  async function refreshState() {
    const result = await apiRequest<PilotState>("/pilot/session");
    setState(result);
    return result;
  }
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Request failed; no success was confirmed.",
      );
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void apiRequest<PilotState>("/pilot/session")
      .then(async (result) => {
        setState(result);
        const saved = await apiRequest<ApiAnnouncement[]>("/announcements");
        setRecords(saved);
        if (saved[0]) apply(saved[0]);
      })
      .catch(() => {
        /* Login is shown for missing/disabled pilot sessions. */
      });
  }, []);
  useEffect(() => {
    if (!state || !record) return;
    const controller = new AbortController();
    let polling = false;
    async function poll() {
      if (polling || controller.signal.aborted) return;
      polling = true;
      try {
        const rows = await apiRequest<ApiDelivery[]>(
          `/deliveries?announcementId=${record!.id}`,
          { signal: controller.signal },
        );
        if (!controller.signal.aborted) setDeliveries(rows);
      } catch (e) {
        if (!controller.signal.aborted)
          setError(e instanceof Error ? e.message : "Delivery refresh failed.");
      } finally {
        polling = false;
      }
    }
    void poll();
    const timer = setInterval(() => void poll(), 2000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [state !== null, record?.id]);
  async function save(): Promise<ApiAnnouncement> {
    const row = await apiRequest<ApiAnnouncement>(
      record ? `/announcements/${record.id}` : "/announcements",
      send(record ? "PATCH" : "POST", {
        title,
        text,
        classroomIds: [state!.classroomId],
        audience: "all",
        recipientIds: [],
        priority: "standard",
        language: "en",
        ...(record ? { revision: record.revision } : {}),
      }),
    );
    apply(row);
    return row;
  }
  const locked =
    !!record &&
    ["approved", "dispatching", "completed", "cancelled"].includes(
      record.status,
    );
  const checks = review?.checks;
  const allChecks =
    checks &&
    checks.details &&
    checks.numbers &&
    checks.audience &&
    checks.language;
  return (
    <main className="main-content" style={{ maxWidth: 1100, margin: "0 auto" }}>
      <p className="eyebrow">AUDIRE · private live prototype</p>
      <h1>Four phones. Real calls. Explicit acknowledgement.</h1>
      <p>
        Local operator workspace · separate from fictional demo data.{" "}
        <Link href="/">Open simulator demo</Link>
      </p>
      <Notice variant="warning" title="Real phone trial">
        Only four consented, Twilio-verified numbers may be enrolled. One
        attempt per recipient; calls only 09:00–18:00 IST. Configuration does
        not prove carrier connectivity. Keys stay in the server’s ignored .env
        file.
      </Notice>
      {error && (
        <p role="alert" className="warning-text">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      {!state ? (
        <Panel
          title="Operator access"
          description="Set PILOT_ENABLED=true and a random PILOT_ACCESS_TOKEN of at least 32 characters on the server."
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                await apiRequest(
                  "/pilot/session",
                  send("POST", { accessToken: token }),
                );
                setToken("");
                await refreshState();
                const saved =
                  await apiRequest<ApiAnnouncement[]>("/announcements");
                setRecords(saved);
                if (saved[0]) apply(saved[0]);
              });
            }}
          >
            <Field label="Pilot access token" htmlFor="pilot-token">
              <Input
                id="pilot-token"
                type="password"
                autoComplete="off"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                required
              />
            </Field>
            <Button type="submit" disabled={busy}>
              Enter private pilot
            </Button>
          </form>
        </Panel>
      ) : (
        <div className="stack">
          <Panel
            title="1. Enroll the four test phones"
            description="Phones must exactly match LIVE_ALLOWED_NUMBERS on the server. Verification is your attestation, not an automated Twilio verification result."
          >
            {!!state.contacts.length && (
              <ul>
                {state.contacts.map((row) => (
                  <li key={row.name}>
                    {row.name} · {row.phone} · {row.language} · {row.consent}
                  </li>
                ))}
              </ul>
            )}
            {!state.contacts.length && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void run(async () => {
                    setState(
                      await apiRequest<PilotState>(
                        "/pilot/contacts",
                        send("PUT", {
                          contacts: phones.map((phone, i) => ({
                            phone,
                            language: langs[i],
                          })),
                          consentConfirmed: consent,
                          twilioVerifiedConfirmed: verified,
                          consentSource: source,
                        }),
                      ),
                    );
                    setPhones(["", "", "", ""]);
                    setMessage("Four contacts saved; no calls placed.");
                  });
                }}
              >
                {phones.map((phone, i) => (
                  <div className="field-grid" key={i}>
                    <Field
                      label={`Phone ${i + 1} · E.164`}
                      htmlFor={`phone-${i}`}
                    >
                      <Input
                        id={`phone-${i}`}
                        type="tel"
                        placeholder="+91…"
                        value={phone}
                        onChange={(e) =>
                          setPhones((old) =>
                            old.map((x, j) => (j === i ? e.target.value : x)),
                          )
                        }
                        required
                      />
                    </Field>
                    <Field
                      label={`Phone ${i + 1} language`}
                      htmlFor={`language-${i}`}
                    >
                      <Select
                        id={`language-${i}`}
                        value={langs[i]}
                        onChange={(e) =>
                          setLangs((old) =>
                            old.map((x, j) =>
                              j === i ? (e.target.value as Language) : x,
                            ),
                          )
                        }
                      >
                        <option value="en">English</option>
                        <option value="hi">Hindi</option>
                        <option value="kn">Kannada</option>
                      </Select>
                    </Field>
                  </div>
                ))}
                <Field label="Consent evidence" htmlFor="pilot-consent">
                  <Input
                    id="pilot-consent"
                    value={source}
                    onChange={(e) => setSource(e.target.value)}
                    required
                    minLength={5}
                    maxLength={200}
                  />
                </Field>
                <label>
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                  />{" "}
                  All four owners agreed to these announcement test calls.
                </label>
                <br />
                <label>
                  <input
                    type="checkbox"
                    checked={verified}
                    onChange={(e) => setVerified(e.target.checked)}
                  />{" "}
                  I verified all four destinations in this Twilio trial account.
                </label>
                <br />
                <Button type="submit" disabled={busy || !consent || !verified}>
                  Save four test contacts
                </Button>
              </form>
            )}
          </Panel>
          <Panel
            title="2. Compose, save and process"
            description="Use external Wispr Flow in the normal text field, or load the exact sample for bundled translations/audio. Arbitrary text requires reviewed manual/live language versions and stored audio."
          >
            <Field label="Saved pilot notice" htmlFor="pilot-saved">
              <Select
                id="pilot-saved"
                value={record?.id ?? ""}
                onChange={(e) => {
                  const row = records.find((x) => x.id === e.target.value);
                  if (row) apply(row);
                }}
              >
                <option value="">New notice</option>
                {records.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.title} · {row.status}
                  </option>
                ))}
              </Select>
            </Field>
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => {
                if (
                  !window.confirm(
                    "Start a new notice? Save any unsaved text first.",
                  )
                )
                  return;
                setRecord(null);
                setReview(null);
                setText("");
                setTitle("Four-phone pilot notice");
                setDeliveries([]);
              }}
            >
              New notice
            </Button>
            <fieldset disabled={busy || locked}>
              <Field label="Announcement title" htmlFor="pilot-title">
                <Input
                  id="pilot-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={120}
                />
              </Field>
              <Field
                label="Announcement text · Wispr Flow compatible"
                htmlFor="pilot-text"
              >
                <textarea
                  className="input"
                  id="pilot-text"
                  rows={8}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  maxLength={5000}
                />
              </Field>
              <p>
                {text.length}/5000 characters · {state.contacts.length} enrolled
                test phones
              </p>
              <Button variant="secondary" onClick={() => setText(SAMPLE_TEXT)}>
                Load exact sample notice
              </Button>{" "}
              <Button
                disabled={
                  !text.trim() || !title.trim() || state.contacts.length !== 4
                }
                onClick={() =>
                  void run(async () => {
                    await save();
                    setMessage("Draft saved to the pilot database.");
                  })
                }
              >
                Save draft
              </Button>{" "}
              <Button
                disabled={!text.trim() || state.contacts.length !== 4}
                onClick={() =>
                  void run(async () => {
                    const saved = await save();
                    apply(
                      await apiRequest<ApiAnnouncement>(
                        `/announcements/${saved.id}/process`,
                        send("POST", { revision: saved.revision }),
                      ),
                    );
                  })
                }
              >
                Process announcement
              </Button>
            </fieldset>
            {record && (
              <p>
                Saved status: {record.status} · revision {record.revision}.
                Approved content is locked; create a new notice for a new trial.
              </p>
            )}
          </Panel>
          {record && review && (
            <>
              <Notice
                title={`Active extraction provider: ${record.processingData?.provider ?? "manual"}`}
              >
                Missing:{" "}
                {record.processingData?.extracted.missing.join(", ") ||
                  "none listed"}
                . All facts require teacher review.
              </Notice>
              <ul>
                {record.processingData?.checks.map((check) => (
                  <li key={check.name}>
                    {check.name}: {check.status} — {check.message}
                  </li>
                ))}
              </ul>
              <fieldset disabled={busy || locked}>
                <EventInformation
                  review={review}
                  onChange={(patch) =>
                    setReview((old) =>
                      old
                        ? {
                            ...old,
                            ...patch,
                            checks: {
                              details: false,
                              numbers: false,
                              audience: false,
                              language: false,
                            },
                            approvedAt: null,
                          }
                        : old,
                    )
                  }
                />
                <Button
                  onClick={() =>
                    void run(async () => {
                      apply(
                        await apiRequest<ApiAnnouncement>(
                          `/announcements/${record.id}/review`,
                          send("PUT", {
                            revision: record.revision,
                            review: { ...review, mode: "manual" },
                          }),
                        ),
                      );
                      setMessage(
                        "Source checks recalculated. Review warnings before approval.",
                      );
                    })
                  }
                >
                  Save verification
                </Button>
              </fieldset>
              <LanguagePreparationPanel
                id={record.id}
                revision={record.revision}
                locked={locked}
                onReadinessChange={readiness}
              />
              <Panel
                title="3. Explicit teacher approval"
                description="Saving source corrections reruns checks. Missing translations or failed checks block approval on the server."
              >
                <fieldset disabled={busy || locked || dirty}>
                  {(
                    [
                      [
                        "details",
                        "I checked event, absolute date/time and venue.",
                      ],
                      [
                        "numbers",
                        "I checked every date, amount and critical number.",
                      ],
                      [
                        "audience",
                        "These four enrolled, consented phones are the intended audience.",
                      ],
                      [
                        "language",
                        "I reviewed each required translation and listened to its stored audio.",
                      ],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      style={{ display: "block", marginBottom: 12 }}
                    >
                      <input
                        type="checkbox"
                        checked={review.checks[key]}
                        onChange={(e) =>
                          setReview((old) =>
                            old
                              ? {
                                  ...old,
                                  checks: {
                                    ...old.checks,
                                    [key]: e.target.checked,
                                  },
                                }
                              : old,
                          )
                        }
                      />{" "}
                      {label}
                    </label>
                  ))}
                  <Button
                    disabled={!allChecks || !languagesReady}
                    onClick={() =>
                      void run(async () => {
                        await apiRequest(
                          `/announcements/${record.id}/review`,
                          send("PUT", {
                            revision: record.revision,
                            review: { ...review, mode: "manual" },
                          }),
                        );
                        apply(
                          await apiRequest<ApiAnnouncement>(
                            `/announcements/${record.id}/approve`,
                            send("POST", {
                              revision: record.revision,
                              review: { ...review, mode: "manual" },
                            }),
                          ),
                        );
                        setMessage(
                          "Teacher approval saved. No phone calls have been queued.",
                        );
                      })
                    }
                  >
                    Approve current revision
                  </Button>
                </fieldset>
              </Panel>
            </>
          )}
          <Panel
            title="4. Real outbound calls"
            description="The worker calls the four allowlisted phones once. Unknown submissions require reconciliation rather than automatic redialling."
          >
            <p>
              Provider configuration:{" "}
              {state.providerConfigured
                ? "configured, connectivity unverified"
                : "incomplete"}
              . Allowlisted phones: {state.allowedCount}/4. Maximum attempts:{" "}
              {state.maxAttempts} (must be 1). Calling hours:{" "}
              {state.withinCallingHours
                ? "open"
                : "closed, 09:00–18:00 IST only"}
              .
            </p>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await refreshState();
                })
              }
            >
              Refresh configuration
            </Button>{" "}
            <Button
              disabled={
                busy ||
                !state.liveReady ||
                record?.status !== "approved" ||
                dirty
              }
              onClick={() => setConfirm(true)}
            >
              Prepare four real calls
            </Button>
            <p>
              Answered: {deliveries.filter((row) => row.answeredBefore).length}{" "}
              · Explicitly acknowledged:{" "}
              {
                deliveries.filter((row) => row.response === "acknowledged")
                  .length
              }{" "}
              · Callback requested:{" "}
              {deliveries.filter((row) => row.callbackRequested).length}.
              Refreshed from saved live delivery records.
            </p>
            {deliveries.map((row) => (
              <article key={row.id} className="panel">
                <strong>
                  {row.parentName} · {row.language}
                </strong>
                <p>
                  Call: {row.call} · Response: {row.response} · Job:{" "}
                  {row.jobState ?? "—"}
                </p>
                {row.error && <p role="alert">{row.error}</p>}
                <Button
                  variant="secondary"
                  disabled={
                    busy ||
                    row.response === "acknowledged" ||
                    row.call === "cancelled"
                  }
                  onClick={() =>
                    void run(async () => {
                      await apiRequest(`/deliveries/${row.id}/cancel`, {
                        method: "POST",
                      });
                      setMessage(
                        "Cancellation saved; provider termination is best effort.",
                      );
                    })
                  }
                >
                  Cancel pending call
                </Button>
              </article>
            ))}
          </Panel>
          <Dialog
            open={confirm}
            onClose={() => setConfirm(false)}
            title="Place four real phone calls now?"
            description="This contacts the four consented, verified, allowlisted phone owners using your Twilio account. No simulator is involved. Each has one attempt; press 1 to acknowledge, 2 to repeat or 3 for callback."
          >
            <Button
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  if (!record) return;
                  const result = await apiRequest<{ created: number }>(
                    `/announcements/${record.id}/dispatch`,
                    send("POST", { revision: record.revision, mode: "live" }),
                  );
                  setConfirm(false);
                  apply(
                    await apiRequest<ApiAnnouncement>(
                      `/announcements/${record.id}`,
                    ),
                  );
                  setMessage(
                    `${result.created} real delivery jobs queued. Watch the saved provider results below.`,
                  );
                })
              }
            >
              Place four real phone calls
            </Button>
          </Dialog>
        </div>
      )}
    </main>
  );
}
