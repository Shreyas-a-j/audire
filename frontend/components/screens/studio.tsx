"use client";
import { PREVIEW_MODE, previewCopy } from "../../lib/preview/config";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  AudioLines,
  Check,
  CircleHelp,
  FileText,
  Save,
  Sparkles,
  Users,
  Plus,
} from "lucide-react";
import { useWorkspace } from "../workspace-provider";
import { DictationHelp } from "../app-shell";
import {
  Button,
  Dialog,
  Field,
  Input,
  Notice,
  PageHeading,
  PageSkeleton,
  PreviewLabel,
  Select,
} from "../ui/primitives";
import { languages } from "../../lib/demo-data";
import {
  MAX_CHARACTERS,
  eligibleRecipients,
  validatePersistentDraft,
} from "../../lib/workflow";
import type { Language, Priority } from "../../lib/types";

export default function Studio({
  initialClassroom,
  initialId,
}: {
  initialClassroom?: string;
  initialId?: string;
}) {
  const {
    workspace,
    ready,
    dirty,
    updateDraft,
    saveDraft,
    useSample,
    process,
    newDraft,
    classrooms,
    parents,
    busy,
    loadError,
    activeAnnouncement,
    openAnnouncement,
  } = useWorkspace();
  const { draft } = workspace;
  const [newDialog, setNewDialog] = useState(false);
  const [help, setHelp] = useState(false),
    [sampleDialog, setSampleDialog] = useState(false),
    [recipientDialog, setRecipientDialog] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const errorRef = useRef<HTMLDivElement>(null),
    applied = useRef<string | null>(null);
  const [openingError, setOpeningError] = useState<string | null>(null);
  const router = useRouter();
  useEffect(() => {
    const key = `${initialId ?? ""}|${initialClassroom ?? ""}`;
    if (!ready || applied.current === key) return;
    applied.current = key;
    if (initialId) {
      if (activeAnnouncement?.id !== initialId)
        void openAnnouncement(initialId).then((success) => {
          if (!success)
            setOpeningError(
              "The requested announcement could not be opened. Return to history and try again.",
            );
        });
      return;
    }
    if (
      initialClassroom &&
      classrooms.some(
        (room) => room.id === initialClassroom && !room.isArchived,
      )
    ) {
      newDraft();
      updateDraft({
        classroomIds: [initialClassroom],
        audience: "all",
        recipientIds: [],
      });
    }
  }, [
    ready,
    initialId,
    initialClassroom,
    classrooms,
    activeAnnouncement,
    openAnnouncement,
    newDraft,
    updateDraft,
  ]);
  useEffect(() => {
    if (errors.length) errorRef.current?.focus();
  }, [errors]);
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
  const locked =
    !!activeAnnouncement &&
    (activeAnnouncement.isArchived ||
      ["completed", "cancelled", "dispatching", "processing"].includes(
        activeAnnouncement.status,
      ));
  const selected = eligibleRecipients(draft, parents, classrooms);
  const availableParents = parents.filter((parent) =>
    parent.classroomIds.some((id) => draft.classroomIds.includes(id)),
  );
  async function processDraft(event: React.FormEvent) {
    event.preventDefault();
    const validation = validatePersistentDraft(draft, parents, classrooms);
    setErrors(validation);
    if (validation.length) return;
    if (await process()) router.push("/verification");
  }
  function sample() {
    useSample();
    setSampleDialog(false);
    setErrors([]);
  }
  return (
    <>
      <PageHeading
        eyebrow="Announcement studio"
        title="Your words. Their understanding."
        description="Start with a thought. We’ll help you make the details clear."
        action={
          <div className="button-group">
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() =>
                draft.text || draft.title ? setNewDialog(true) : newDraft()
              }
            >
              <Plus size={16} aria-hidden="true" />
              New draft
            </Button>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() =>
                draft.text || draft.title ? setSampleDialog(true) : sample()
              }
            >
              <Sparkles size={16} aria-hidden="true" />
              Try the judge’s sample
            </Button>
          </div>
        }
      />
      <ol className="workflow-steps" aria-label="Announcement steps">
        <li aria-current="step">
          <span>1</span>Compose
        </li>
        <li>
          <span>2</span>Verify details
        </li>
        <li>
          <span>3</span>Teacher approval
        </li>
      </ol>
      {loadError && (
        <Notice variant="warning" title="School records unavailable">
          {loadError}
        </Notice>
      )}
      {activeAnnouncement && (
        <Notice
          title={`Saved announcement · ${activeAnnouncement.status.replaceAll("_", " ")}`}
        >
          {activeAnnouncement.status === "approved"
            ? "Editing approved content requires a fresh revision and renewed teacher approval."
            : activeAnnouncement.status === "completed" ||
                activeAnnouncement.isArchived
              ? "This historical announcement is locked. Duplicate it from history to create a new draft."
              : `Revision ${draft.revision}. Saved content can be reopened from announcement history.`}
        </Notice>
      )}
      <form onSubmit={processDraft} noValidate>
        <fieldset disabled={busy || locked || !!loadError}>
          {errors.length > 0 && (
            <div
              ref={errorRef}
              tabIndex={-1}
              className="error-summary"
              role="alert"
            >
              <h2>A few details need your attention.</h2>
              <ul>
                {errors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="studio-grid">
            <section className="editor-panel" aria-labelledby="editor-heading">
              <div className="editor-heading">
                <span className="eyebrow" id="editor-heading">
                  <FileText size={14} aria-hidden="true" /> Compose your
                  announcement
                </span>
                <span className="save-state">
                  <span
                    className={dirty ? "unsaved-dot" : "saved-dot"}
                    aria-hidden="true"
                  />
                  {dirty
                    ? "Unsaved changes"
                    : draft.savedAt
                      ? previewCopy("Saved to school database")
                      : "New draft"}
                </span>
              </div>
              <div className="editor-fields">
                <Field
                  label="Announcement title"
                  htmlFor="announcement-title"
                  required
                >
                  <Input
                    id="announcement-title"
                    name="title"
                    autoComplete="off"
                    maxLength={120}
                    value={draft.title}
                    onChange={(event) =>
                      updateDraft({ title: event.target.value })
                    }
                    placeholder="Give this update a clear title"
                    required
                  />
                </Field>
                <label className="editor-label" htmlFor="announcement-text">
                  What would you like to share?{" "}
                  <span aria-hidden="true">*</span>
                </label>
                <textarea
                  id="announcement-text"
                  name="announcement"
                  className="announcement-editor"
                  lang={draft.language}
                  value={draft.text}
                  onChange={(event) =>
                    updateDraft({ text: event.target.value })
                  }
                  placeholder="Dear parents,…"
                  maxLength={MAX_CHARACTERS}
                  aria-describedby="dictation-hint character-count"
                  required
                  spellCheck
                />
                <div className="editor-bottom">
                  <span id="dictation-hint">
                    <AudioLines size={15} aria-hidden="true" />
                    Type, paste, or dictate with Wispr Flow
                  </span>
                  <span id="character-count">
                    {draft.text.length.toLocaleString("en-IN")} / 5,000
                    characters
                  </span>
                </div>
              </div>
              <div className="dictation-tip">
                <CircleHelp size={18} aria-hidden="true" />
                <p>
                  Using Wispr Flow? Click in the editor, activate your
                  configured shortcut, and speak naturally.
                </p>
                <Button variant="ghost" onClick={() => setHelp(true)}>
                  How it works <ArrowRight size={14} aria-hidden="true" />
                </Button>
              </div>
            </section>
            <aside className="audience-panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">The right people</p>
                  <h2>Who is this for?</h2>
                </div>
                <Users size={20} aria-hidden="true" />
              </div>
              <PreviewLabel>
                {previewCopy(" School database · consent-aware audience ")}
              </PreviewLabel>
              <fieldset className="classroom-selector">
                <legend>
                  Classrooms <span aria-hidden="true">*</span>
                </legend>
                {classrooms
                  .filter((room) => !room.isArchived)
                  .map((room) => (
                    <label
                      className={`classroom-option ${draft.classroomIds.includes(room.id) ? "selected" : ""}`}
                      key={room.id}
                    >
                      <input
                        type="checkbox"
                        checked={draft.classroomIds.includes(room.id)}
                        onChange={(event) =>
                          updateDraft({
                            classroomIds: event.target.checked
                              ? [...draft.classroomIds, room.id]
                              : draft.classroomIds.filter(
                                  (id) => id !== room.id,
                                ),
                          })
                        }
                      />
                      <span>
                        {room.name}
                        <small>
                          {
                            parents.filter((parent) =>
                              parent.classroomIds.includes(room.id),
                            ).length
                          }{" "}
                          enrolled parent profiles
                        </small>
                      </span>
                    </label>
                  ))}
              </fieldset>
              <Field label="Recipients" htmlFor="audience">
                <Select
                  id="audience"
                  value={draft.audience}
                  onChange={(event) => {
                    const audience = event.target.value as "all" | "selected";
                    updateDraft({ audience });
                    if (audience === "selected") setRecipientDialog(true);
                  }}
                >
                  <option value="all">All parents in selected classes</option>
                  <option value="selected">Choose individual parents</option>
                </Select>
              </Field>
              {draft.audience === "selected" && (
                <Button
                  variant="ghost"
                  onClick={() => setRecipientDialog(true)}
                >
                  Choose parents ({selected.length}){" "}
                  <ArrowRight size={14} aria-hidden="true" />
                </Button>
              )}
              <Field label="Announcement language" htmlFor="source-language">
                <Select
                  id="source-language"
                  value={draft.language}
                  onChange={(event) =>
                    updateDraft({ language: event.target.value as Language })
                  }
                >
                  {Object.entries(languages).map(([code, language]) => (
                    <option value={code} key={code}>
                      {language.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <fieldset className="priority-selector">
                <legend>Priority</legend>
                <div className="segmented-control">
                  {(["standard", "important", "urgent"] as Priority[]).map(
                    (priority) => (
                      <label key={priority}>
                        <input
                          type="radio"
                          name="priority"
                          value={priority}
                          checked={draft.priority === priority}
                          onChange={() => updateDraft({ priority })}
                        />
                        <span>{priority}</span>
                      </label>
                    ),
                  )}
                </div>
              </fieldset>
              <div className="recipient-summary">
                <Users size={18} aria-hidden="true" />
                <div>
                  <strong>
                    {selected.length}{" "}
                    {selected.length === 1 ? "parent" : "parents"} selected
                  </strong>
                  <span>
                    {new Set(selected.map((parent) => parent.language)).size}{" "}
                    language preferences
                  </span>
                </div>
              </div>
              <p className="field-hint">
                Only currently enrolled parents with granted consent are
                eligible. Opted-out and unknown-consent parents are excluded.
              </p>
            </aside>
          </div>
          <div className="studio-actions">
            <p>
              <span className="keyboard-key">Next</span> Review every detail
              before approval.
              <br />
              <span className="muted">
                {PREVIEW_MODE
                  ? "Processing saves this browser draft and opens predefined sample hints or manual fields. No AI service runs."
                  : "Processing saves the draft, extracts supported details and opens teacher verification. The active provider is shown there."}
              </span>
            </p>
            <div className="button-group">
              <Button
                variant="secondary"
                onClick={() => void saveDraft()}
                disabled={
                  busy ||
                  !!loadError ||
                  activeAnnouncement?.isArchived ||
                  activeAnnouncement?.status === "completed"
                }
              >
                <Save size={16} aria-hidden="true" />
                Save draft
              </Button>
              <Button
                type="submit"
                disabled={
                  busy ||
                  !!loadError ||
                  activeAnnouncement?.isArchived ||
                  activeAnnouncement?.status === "completed"
                }
              >
                {busy ? "Processing / saving…" : "Process announcement"}{" "}
                <ArrowRight size={16} aria-hidden="true" />
              </Button>
            </div>
          </div>
        </fieldset>
      </form>
      <p className="privacy-note">
        {previewCopy(
          " Choose Save or Process to store your draft in the school database. Unsaved changes remain in this tab until saving. ",
        )}
      </p>
      <Dialog
        open={newDialog}
        onClose={() => setNewDialog(false)}
        title="Start a fresh draft?"
        description={previewCopy(
          "This replaces the current draft in this tab. All previously saved drafts and approvals remain in the school database.",
        )}
      >
        <div className="dialog-actions">
          <Button variant="secondary" onClick={() => setNewDialog(false)}>
            Keep current draft
          </Button>
          <Button
            onClick={() => {
              newDraft();
              setErrors([]);
              setNewDialog(false);
            }}
          >
            Start new draft
          </Button>
        </div>
      </Dialog>
      <Dialog
        open={help}
        onClose={() => setHelp(false)}
        title="Dictate with Wispr Flow"
        description="Use the installed app on your device to enter text directly into AUDIRE."
      >
        <DictationHelp />
        <Notice>
          AUDIRE is not recording audio. Review dictated text just as you would
          typed text.
        </Notice>
      </Dialog>
      <Dialog
        open={sampleDialog}
        onClose={() => setSampleDialog(false)}
        title="Replace this draft with the sample?"
        description="Your current text, audience and review checks will be replaced in this tab. The sample is text only; extracted details still require teacher verification."
      >
        <div className="dialog-actions">
          <Button variant="secondary" onClick={() => setSampleDialog(false)}>
            Keep my draft
          </Button>
          <Button onClick={sample}>
            Load sample <ArrowRight size={16} aria-hidden="true" />
          </Button>
        </div>
      </Dialog>
      <Dialog
        open={recipientDialog}
        onClose={() => setRecipientDialog(false)}
        title="Choose individual parents"
        description={previewCopy(
          "Enrolled profiles from the school database. Only parents with granted consent can be selected.",
        )}
      >
        <div className="recipient-list">
          {availableParents.length ? (
            availableParents.map((parent) => (
              <label key={parent.id} className="recipient-option">
                <input
                  type="checkbox"
                  disabled={busy || parent.consent !== "granted"}
                  checked={draft.recipientIds.includes(parent.id)}
                  onChange={(event) =>
                    updateDraft({
                      recipientIds: event.target.checked
                        ? [...draft.recipientIds, parent.id]
                        : draft.recipientIds.filter((id) => id !== parent.id),
                    })
                  }
                />
                <span>
                  <strong>{parent.name}</strong>
                  <small>
                    {parent.studentName} · {languages[parent.language].name} ·{" "}
                    {parent.consent === "granted"
                      ? "Consent granted"
                      : parent.consent === "revoked"
                        ? "Opted out"
                        : "Consent unknown"}
                  </small>
                </span>
              </label>
            ))
          ) : (
            <p>Select a classroom first.</p>
          )}
        </div>
        <div className="dialog-actions">
          <Button onClick={() => setRecipientDialog(false)}>
            <Check size={16} aria-hidden="true" />
            Done · {draft.recipientIds.length} selected
          </Button>
        </div>
      </Dialog>
    </>
  );
}
