"use client";
import { previewCopy } from "../../lib/preview/config";
import { PREVIEW_MODE } from "../../lib/preview/config";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, CheckCheck, ClipboardCheck, Save } from "lucide-react";
import { useWorkspace } from "../workspace-provider";
import {
  Button,
  ButtonLink,
  Dialog,
  EmptyState,
  Notice,
  PageHeading,
  PageSkeleton,
  Panel,
} from "../ui/primitives";
import { EventInformation, OriginalAnnouncement } from "../verification-parts";
import {
  absoluteEventTime,
  eligibleRecipients,
  validatePersistentDraft,
} from "../../lib/workflow";
import LanguagePreparationPanel from "../language-preparation";
import type { Review } from "../../lib/types";
export default function Verification({ initialId }: { initialId?: string }) {
  const {
    workspace,
    ready,
    busy,
    loadError,
    classrooms,
    parents,
    activeAnnouncement,
    openAnnouncement,
    updateReview,
    approveReview,
    saveReview,
  } = useWorkspace();
  const [confirmation, setConfirmation] = useState(false);
  const [languageReadiness, setLanguageReadiness] = useState<{
    key: string;
    ready: boolean;
  } | null>(null);
  const readinessKey = `${activeAnnouncement?.id}:${activeAnnouncement?.revision}`;
  const handleLanguageReadiness = useCallback(
    (value: boolean) =>
      setLanguageReadiness({ key: readinessKey, ready: value }),
    [readinessKey],
  );
  const requested = useRef<string | null>(null);
  const [openingError, setOpeningError] = useState<string | null>(null);
  useEffect(() => {
    if (ready && initialId && requested.current !== initialId) {
      requested.current = initialId;
      if (activeAnnouncement?.id !== initialId)
        void openAnnouncement(initialId).then((success) => {
          if (!success)
            setOpeningError(
              "The requested announcement could not be opened. Return to history and try again.",
            );
        });
    }
  }, [ready, initialId, activeAnnouncement, openAnnouncement]);
  if (
    !ready ||
    (initialId && activeAnnouncement?.id !== initialId && !openingError)
  )
    return <PageSkeleton />;
  if (openingError)
    return (
      <Notice variant="warning" title="Announcement unavailable">
        {openingError}
      </Notice>
    );
  const { draft, review } = workspace;
  if (loadError)
    return (
      <>
        <PageHeading
          eyebrow="Teacher verification"
          title="School records could not be loaded."
          description={previewCopy("Your saved announcements remain in the database.")}
        />
        <Notice variant="warning">{loadError}</Notice>
      </>
    );
  if (
    activeAnnouncement &&
    !review &&
    ["completed", "approved"].includes(activeAnnouncement.status)
  )
    return (
      <>
        <PageHeading
          eyebrow="Historical announcement"
          title={draft.title}
          description={`Stored revision ${draft.revision} · read-only language and audio evidence`}
        />
        <Notice>
          Historical records are preserved. Duplicate the announcement to create
          an editable draft; new approval requires the current source and
          language safeguards.
        </Notice>
        <OriginalAnnouncement text={draft.text} language={draft.language} />
        <LanguagePreparationPanel
          id={activeAnnouncement.id}
          revision={draft.revision}
          locked
          onReadinessChange={handleLanguageReadiness}
        />
      </>
    );
  if (!review || review.revision !== draft.revision || !activeAnnouncement)
    return (
      <>
        <PageHeading
          eyebrow="Teacher verification"
          title="A moment for the important details."
          description="Compose and process a saved announcement before reviewing it."
        />
        <EmptyState
          title="No announcement is ready for review"
          description="Open a saved draft from history or compose a new announcement. Any content edit requires processing and renewed verification."
          action={
            <ButtonLink href="/studio">
              Open announcement studio{" "}
              <ClipboardCheck size={16} aria-hidden="true" />
            </ButtonLink>
          }
        />
      </>
    );
  const selected = eligibleRecipients(draft, parents, classrooms);
  const classNames = draft.classroomIds
    .map(
      (id) =>
        classrooms.find((room) => room.id === id)?.name ?? "Archived classroom",
    )
    .join(", ");
  const approved =
    activeAnnouncement.status === "approved" && !!review.approvedAt;
  const locked =
    activeAnnouncement.isArchived ||
    !["review_required", "approved"].includes(activeAnnouncement.status);
  const eligible =
    !validatePersistentDraft(draft, parents, classrooms).length &&
    review.revision === draft.revision &&
    !!review.event.trim() &&
    !!review.location.trim() &&
    !!review.numbers.trim() &&
    !!absoluteEventTime(review.date, review.time) &&
    Object.values(review.checks).every(Boolean) &&
    !locked &&
    languageReadiness?.key === readinessKey &&
    languageReadiness.ready &&
    !activeAnnouncement.processingData?.checks.some(
      (check) => check.status === "failed",
    );
  const checks: {
    key: keyof Review["checks"];
    label: string;
    detail: string;
  }[] = [
    {
      key: "details",
      label: "The event, date, time and location match my announcement.",
      detail: "Check the absolute date and IST time against the original text.",
    },
    {
      key: "numbers",
      label: "I have checked every critical number and date.",
      detail: "Include fees, durations, deadlines and room numbers.",
    },
    {
      key: "audience",
      label: "The selected classrooms, recipients and priority are correct.",
      detail: `${selected.length} eligible parents · ${classNames} · ${draft.priority} priority`,
    },
    {
      key: "language",
      label:
        "I have reviewed every required language and listened to available audio.",
      detail:
        "Language reviews, warnings and available audio must be inspected. No call will be dispatched.",
    },
  ];
  return (
    <>
      <PageHeading
        eyebrow="Teacher verification"
        title="Good communication starts with clarity."
        description={`Reviewing “${draft.title}” · revision ${draft.revision}`}
        action={
          <ButtonLink href="/studio" variant="secondary">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to edit
          </ButtonLink>
        }
      />
      <ol className="workflow-steps" aria-label="Announcement steps">
        <li>
          <span>1</span>Compose
        </li>
        <li aria-current={approved ? undefined : "step"}>
          <span>2</span>Verify details
        </li>
        <li>
          <span>3</span>Teacher approval
        </li>
      </ol>
      <Notice
        variant={approved ? "success" : "warning"}
        title={
          approved
            ? "Teacher approval saved. No calls placed."
            : "Extraction suggestions · teacher verification required."
        }
      >
        {approved
          ? previewCopy("The current revision and teacher verification are stored in the school database. Editing the announcement requires renewed approval.")
          : "Inspect the extraction, correct unknown or incorrect fields, then save verification to rerun source checks. Prepare and review the required language versions and listen to available audio."}
      </Notice>
      {activeAnnouncement.processingData && (
        <Panel
          title={`Active provider: ${activeAnnouncement.processingData.provider === "preview" ? "Browser preview · predefined sample / manual" : activeAnnouncement.processingData.provider === "local" ? "Local deterministic fallback" : "Gemini"}`}
          description={PREVIEW_MODE ? "Exact sample hints and manual fields only. No AI service or backend parser is running." : "Local parsing supports limited English notice formats, not unrestricted natural language."}
        >
          <p>
            Creation reference:{" "}
            {new Date(
              activeAnnouncement.processingData.reference,
            ).toLocaleString("en-IN", {
              timeZone: "Asia/Kolkata",
              dateStyle: "medium",
              timeStyle: "short",
            })}{" "}
            · Asia/Kolkata. Relative dates use creation time.
          </p>
          {activeAnnouncement.processingData.fallbackReason && (
            <Notice variant="warning">
              {activeAnnouncement.processingData.fallbackReason}
            </Notice>
          )}
          <p>
            Initially unknown fields:{" "}
            {activeAnnouncement.processingData.extracted.missing.join(", ") ||
              "None detected"}
          </p>
          {!!activeAnnouncement.processingData.extracted.ambiguous.length && (
            <Notice
              variant="warning"
              title="Extraction review notes · provider reported"
            >
              {activeAnnouncement.processingData.extracted.ambiguous.join(" ")}
            </Notice>
          )}
          {activeAnnouncement.processingData.checks
            .filter((check) => check.status === "failed")
            .map((check, i) => (
              <Notice
                key={i}
                variant="warning"
                title={`${check.name}: needs correction`}
              >
                {check.message}
              </Notice>
            ))}
          <details className="metric-definitions">
            <summary>
              All deterministic source checks (
              {activeAnnouncement.processingData.checks.length})
            </summary>
            {activeAnnouncement.processingData.checks.map((check, i) => (
              <Notice
                key={i}
                variant={check.status === "failed" ? "warning" : "info"}
                title={`${check.name}: ${check.status} · deterministic`}
              >
                {check.message}
              </Notice>
            ))}
          </details>
        </Panel>
      )}
      <div className="verification-grid">
        <div className="stack">
          <fieldset disabled={approved || locked || busy}>
            <EventInformation review={review} onChange={updateReview} />
          </fieldset>
          <OriginalAnnouncement text={draft.text} language={draft.language} />
          <LanguagePreparationPanel
            id={activeAnnouncement.id}
            revision={draft.revision}
            locked={approved || locked || busy}
            onReadinessChange={handleLanguageReadiness}
          />
        </div>
        <aside className="approval-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">A teacher’s careful eye</p>
              <h2>Ready for teacher approval?</h2>
            </div>
            <ClipboardCheck size={21} aria-hidden="true" />
          </div>
          <p className="muted">
            Fill in the event details, then confirm each item. Editing details
            resets these checks.
          </p>
          <fieldset disabled={busy || approved || locked}>
            <div className="verification-checks">
              {checks.map((item) => (
                <label key={item.key}>
                  <input
                    type="checkbox"
                    checked={review.checks[item.key]}
                    onChange={(event) =>
                      updateReview({
                        checks: {
                          ...review.checks,
                          [item.key]: event.target.checked,
                        },
                      })
                    }
                  />
                  <span>
                    <strong>{item.label}</strong>
                    <small>{item.detail}</small>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <p className="approval-progress">
            {Object.values(review.checks).filter(Boolean).length} of 4 checks
            confirmed
          </p>
          <Button
            className="full-width"
            disabled={busy || approved || !eligible}
            onClick={() => setConfirmation(true)}
            aria-describedby="approval-requirements"
          >
            <CheckCheck size={16} aria-hidden="true" />
            {approved ? "Approved" : "Approve announcement"}
          </Button>
          <p className="field-hint" id="approval-requirements">
            {approved
              ? previewCopy("The school database has the approved revision.")
              : !eligible
                ? "Complete event details, all four checks, required language reviews and an eligible audience. Save corrections to rerun failed checks."
                : previewCopy("Approval is stored in the database. It does not schedule calls.")}
          </p>
          <Button
            variant="ghost"
            disabled={busy || approved || locked}
            onClick={() => void saveReview()}
          >
            <Save size={15} aria-hidden="true" />
            Save manual verification
          </Button>
          {approved && (
            <ButtonLink
              href={`/deliveries?announcementId=${activeAnnouncement.id}`}
            >
              Prepare simulated delivery
            </ButtonLink>
          )}
          <ButtonLink href="/history" variant="secondary">
            View announcement history
          </ButtonLink>
        </aside>
      </div>
      <Dialog
        open={confirmation}
        onClose={() => !busy && setConfirmation(false)}
        title="Save teacher approval?"
        description={previewCopy("The server will validate the current revision, structured details, consent eligibility and every confirmation. This will not place calls.")}
      >
        <dl className="detail-list">
          <div>
            <dt>Announcement</dt>
            <dd>{draft.title}</dd>
          </div>
          <div>
            <dt>Eligible recipients</dt>
            <dd>{selected.length} demo parents</dd>
          </div>
        </dl>
        <div className="dialog-actions">
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => setConfirmation(false)}
          >
            Keep reviewing
          </Button>
          <Button
            disabled={busy || !eligible}
            onClick={async () => {
              if (await approveReview()) setConfirmation(false);
            }}
          >
            <CheckCheck size={16} aria-hidden="true" />
            {busy ? "Saving approval…" : "Save teacher approval"}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
