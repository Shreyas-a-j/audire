"use client";
import { PREVIEW_MODE, previewCopy } from "../../lib/preview/config";
import { useRef, useState } from "react";
import {
  Phone,
  PhoneOff,
  CheckCheck,
  RotateCcw,
  MessageSquare,
} from "lucide-react";
import { useWorkspace } from "../workspace-provider";
import { useDeliveryFeed } from "../use-delivery-feed";
import DeliveryProgress from "../delivery-progress";
import {
  Button,
  ButtonLink,
  Field,
  Notice,
  PageHeading,
  Panel,
  Select,
  StatusBadge,
} from "../ui/primitives";
import { apiRequest } from "../../lib/api-client";
import {
  canUseKeypad,
  phoneEvent,
  type CallAction,
  type EventResult,
} from "../../lib/delivery-types";
import { languages } from "../../lib/demo-data";
import { formatTime } from "../../lib/format";
export default function Simulator({ initialId = "" }: { initialId?: string }) {
  const { announcements } = useWorkspace();
  const [announcementId, setAnnouncementId] = useState(initialId),
    [parentId, setParentId] = useState(""),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  const feed = useDeliveryFeed(announcementId, true, "simulation");
  const calls = feed.records.filter((row) => row.mode === "simulation");
  const selected = calls.find((row) => row.id === parentId) ?? calls[0];
  const audio = useRef<HTMLAudioElement>(null),
    pending = useRef(false);
  async function act(action: CallAction) {
    if (!selected || !selected.attempt || pending.current) return;
    pending.current = true;
    setBusy(true);
    setNotice("");
    try {
      const result = await apiRequest<EventResult>(
        `/deliveries/${selected.id}/events`,
        {
          method: "POST",
          body: JSON.stringify(
            phoneEvent(selected, action, crypto.randomUUID()),
          ),
        },
      );
      feed.update(result.delivery);
      setNotice(
        result.ignored
          ? `The event was not applied (${result.reason}). The current saved call state is shown.`
          : action === "acknowledge"
            ? previewCopy("Acknowledgement saved in PostgreSQL. The teacher dashboard will update.")
            : action === "callback"
              ? "Callback request saved. This does not count as acknowledgement."
              : action === "repeat"
                ? "Repeat request saved. Playing the same approved language version again."
                : "Call event saved.",
      );
      if (action === "repeat" && !result.ignored && audio.current) {
        audio.current.currentTime = 0;
        await audio.current
          .play()
          .catch(() =>
            setNotice(
              "Repeat request saved. Press Play to restart audio in this browser.",
            ),
          );
      }
    } catch (failure) {
      setNotice(
        failure instanceof Error
          ? failure.message
          : "The event could not be confirmed. Refresh to read the saved call state.",
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  const talking = canUseKeypad(selected),
    incoming = selected?.attempt?.state === "ringing";
  return (
    <>
      <PageHeading
        eyebrow="Parent phone · simulation"
        title="Experience the announcement as a parent."
        description={PREVIEW_MODE ? "Browser-only phone simulation with fictional contacts and locally saved responses. No backend or telephone network is used." : "A real backend event workflow using fictional contacts. No telephone network, microphone or recording is used."}
        action={
          <ButtonLink href="/deliveries" variant="secondary">
            Delivery tracker
          </ButtonLink>
        }
      />
      <Notice title="SIMULATION · no real phone call">
        Queue an approved notice in the delivery tracker, select a demonstration
        parent, answer, then press Play. Keys 1, 2 and 3 send persisted
        application events.
      </Notice>
      <div className="field-grid">
        <Field label="Simulated announcement" htmlFor="sim-announcement">
          <Select
            id="sim-announcement"
            value={announcementId}
            disabled={busy}
            onChange={(e) => {
              setAnnouncementId(e.target.value);
              setParentId("");
              setNotice("");
            }}
          >
            <option value="">All simulated notices</option>
            {announcements
              .filter(
                (row) =>
                  !row.isArchived &&
                  ["approved", "dispatching", "completed"].includes(row.status),
              )
              .map((row) => (
                <option key={row.id} value={row.id}>
                  {row.title} · {row.status}
                </option>
              ))}
          </Select>
        </Field>
        <Field label="Demonstration parent" htmlFor="sim-parent">
          <Select
            id="sim-parent"
            value={selected?.id ?? ""}
            disabled={busy || !calls.length}
            onChange={(e) => {
              audio.current?.pause();
              setParentId(e.target.value);
              setNotice("");
            }}
          >
            {!calls.length && (
              <option value="">No queued simulation deliveries</option>
            )}
            {calls.map((row) => (
              <option key={row.id} value={row.id}>
                {row.parentName} · {languages[row.language].name}
                {!announcementId ? ` · ${row.announcementTitle}` : ""}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      {feed.error && <Notice variant="warning">{feed.error}</Notice>}
      {notice && (
        <p role="status" className="notice notice-info">
          {notice}
        </p>
      )}
      <div className="simulation-grid">
        <section
          className="simulated-phone"
          aria-label="Simulated parent phone"
          tabIndex={0}
          onKeyDown={(event) => {
            if (
              !talking ||
              busy ||
              ["INPUT", "TEXTAREA", "SELECT"].includes(
                (event.target as HTMLElement).tagName,
              )
            )
              return;
            const action = (
              { "1": "acknowledge", "2": "repeat", "3": "callback" } as Record<
                string,
                CallAction
              >
            )[event.key];
            if (action) {
              event.preventDefault();
              void act(action);
            }
          }}
        >
          <p className="eyebrow">
            {selected?.attempt?.endedAt
              ? "SIMULATED CALL · ENDED"
              : incoming
                ? "SIMULATED INCOMING CALL"
                : talking
                  ? "SIMULATED CALL · CONNECTED"
                  : "SIMULATED PARENT PHONE"}
          </p>
          <Phone size={30} aria-hidden="true" />
          <h2>{selected?.parentName ?? "Choose a queued parent"}</h2>
          <p>
            {selected
              ? `${languages[selected.language].native} · attempt ${selected.attempt?.number ?? "pending"}`
              : "Use the delivery tracker to queue an approved notice."}
          </p>
          <div
            className="status-legend"
            aria-label="Current saved call and response"
          >
            <StatusBadge status={selected?.call ?? "pending"} />
            <StatusBadge status={selected?.response ?? "awaiting"} />
          </div>
          {selected?.nextAttemptAt && (
            <p className="field-hint">
              Next controlled attempt: {formatTime(selected.nextAttemptAt)}
            </p>
          )}
          {selected?.error && (
            <Notice variant="warning">Worker policy: {selected.error}</Notice>
          )}
          <div className="panel-actions">
            <Button
              disabled={busy || !incoming}
              onClick={() => void act("answer")}
            >
              <Phone size={15} aria-hidden="true" />
              Answer
            </Button>
            <Button
              variant="danger"
              disabled={busy || !incoming}
              onClick={() => void act("decline")}
            >
              <PhoneOff size={15} aria-hidden="true" />
              Decline
            </Button>
          </div>
          {talking && selected?.audioUrl && (
            <div className="stack">
              <p className="field-hint">
                {selected.audioProvider === "bundled_espeak_ng"
                  ? "Bundled synthetic demo audio · not a live provider call"
                  : "Stored Sarvam-generated announcement audio · simulated call"}
              </p>
              <audio
                key={selected.audioUrl}
                ref={audio}
                controls
                preload="metadata"
                src={selected.audioUrl}
                aria-label={`${languages[selected.language].name} simulated call audio`}
              />
            </div>
          )}
          <div className="phone-keypad" aria-label="Phone response keys">
            <Button
              disabled={busy || !talking}
              onClick={() => void act("acknowledge")}
            >
              <b>1</b>
              <CheckCheck size={16} aria-hidden="true" />
              <span>Acknowledge</span>
            </Button>
            <Button
              variant="secondary"
              disabled={busy || !talking}
              onClick={() => void act("repeat")}
            >
              <b>2</b>
              <RotateCcw size={16} aria-hidden="true" />
              <span>Repeat</span>
            </Button>
            <Button
              variant="secondary"
              disabled={busy || !talking}
              onClick={() => void act("callback")}
            >
              <b>3</b>
              <MessageSquare size={16} aria-hidden="true" />
              <span>Request callback</span>
            </Button>
          </div>
          <Button
            variant="danger"
            disabled={busy || !talking}
            onClick={() => void act("end")}
          >
            <PhoneOff size={16} aria-hidden="true" />
            End without acknowledging
          </Button>
          <div className="panel-actions">
            <Button
              variant="ghost"
              disabled={busy || !incoming}
              onClick={() => void act("no_answer")}
            >
              Simulate no answer
            </Button>
            <Button
              variant="ghost"
              disabled={busy || !incoming}
              onClick={() => void act("fail")}
            >
              Simulate call failure
            </Button>
          </div>
          <p className="field-hint">
            Answering or repeating never acknowledges. Only key 1 confirms
            receipt; key 3 requests a callback and ends this simulated call.
          </p>
        </section>
        <div className="stack">
          <Panel
            title="The parent’s language version"
            description={
              selected?.announcementTitle ?? "No simulated delivery selected"
            }
          >
            <p
              className="original-announcement"
              lang={selected?.language ?? "en"}
            >
              {selected?.text ??
                "Approved language text appears after a delivery is queued."}
            </p>
            <p className="field-hint">
              This is a judge-controlled demonstration identity, not production
              parent authentication.
            </p>
          </Panel>
          <DeliveryProgress summary={feed.summary} error={feed.error} />
        </div>
      </div>
    </>
  );
}
