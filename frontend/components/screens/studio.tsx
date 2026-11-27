"use client";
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
import {
  languages,
  previewClassrooms,
  previewParents,
} from "../../lib/demo-data";
import { MAX_CHARACTERS, recipients, validateDraft } from "../../lib/workflow";
import type { Language, Priority } from "../../lib/types";

export default function Studio({
  initialClassroom,
}: {
  initialClassroom?: string;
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
  } = useWorkspace();
  const { draft } = workspace;
  const [newDialog, setNewDialog] = useState(false);
  const [help, setHelp] = useState(false),
    [sampleDialog, setSampleDialog] = useState(false),
    [recipientDialog, setRecipientDialog] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const errorRef = useRef<HTMLDivElement>(null),
    applied = useRef(false);
  const router = useRouter();
  useEffect(() => {
    if (ready && !applied.current) {
      applied.current = true;
      if (
        initialClassroom &&
        previewClassrooms.some((room) => room.id === initialClassroom)
      )
        updateDraft({
          classroomIds: [initialClassroom],
          audience: "all",
          recipientIds: [],
        });
    }
  }, [ready, initialClassroom, updateDraft]);
  useEffect(() => {
    if (errors.length) errorRef.current?.focus();
  }, [errors]);
  if (!ready) return <PageSkeleton />;
  const selected = recipients(draft);
  const availableParents = previewParents.filter((parent) =>
    draft.classroomIds.includes(parent.classroomId),
  );
  function processDraft(event: React.FormEvent) {
    event.preventDefault();
    const validation = validateDraft(draft);
    setErrors(validation);
    if (validation.length) return;
    process();
    router.push("/verification");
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
              onClick={() =>
                draft.text || draft.title ? setNewDialog(true) : newDraft()
              }
            >
              <Plus size={16} aria-hidden="true" />
              New draft
            </Button>
            <Button
              variant="secondary"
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
          <span>3</span>Demo approval
        </li>
      </ol>
      <form onSubmit={processDraft} noValidate>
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
                    ? "Saved on this browser"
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
                What would you like to share? <span aria-hidden="true">*</span>
              </label>
              <textarea
                id="announcement-text"
                name="announcement"
                className="announcement-editor"
                lang={draft.language}
                value={draft.text}
                onChange={(event) => updateDraft({ text: event.target.value })}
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
                  {draft.text.length.toLocaleString("en-IN")} / 5,000 characters
                </span>
              </div>
            </div>
            <div className="dictation-tip">
              <CircleHelp size={18} aria-hidden="true" />
              <p>
                Using Wispr Flow? Click in the editor, activate your configured
                shortcut, and speak naturally.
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
            <PreviewLabel>Temporary classroom & parent data</PreviewLabel>
            <fieldset className="classroom-selector">
              <legend>
                Classrooms <span aria-hidden="true">*</span>
              </legend>
              {previewClassrooms.map((room) => (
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
                          : draft.classroomIds.filter((id) => id !== room.id),
                      })
                    }
                  />
                  <span>
                    {room.name}
                    <small>10 fictional parent profiles</small>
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
              <Button variant="ghost" onClick={() => setRecipientDialog(true)}>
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
            {selected.some((parent) => parent.consent === "unknown") && (
              <p className="field-hint warning-text">
                Includes preview profiles with unknown consent. Live dispatch
                will require current consent.
              </p>
            )}
          </aside>
        </div>
        <div className="studio-actions">
          <p>
            <span className="keyboard-key">Next</span>Review every detail before
            approval.
            <br />
            <span className="muted">
              Processing opens a local preview; no AI service is called.
            </span>
          </p>
          <div className="button-group">
            <Button variant="secondary" onClick={saveDraft}>
              <Save size={16} aria-hidden="true" />
              Save draft
            </Button>
            <Button type="submit">
              Process announcement <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </div>
        </div>
      </form>
      <p className="privacy-note">
        Drafts are saved only when you choose Save or Process. They stay in this
        browser, not the school database.
      </p>
      <Dialog
        open={newDialog}
        onClose={() => setNewDialog(false)}
        title="Start a fresh draft?"
        description="This replaces the current draft in this tab. Any saved approval copies remain in your history."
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
        description="Your current text, audience and review checks will be replaced in this tab. The sample uses authored demonstration translations."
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
        description="Fictional, local preview profiles. The parent roster API is not connected."
      >
        <div className="recipient-list">
          {availableParents.length ? (
            availableParents.map((parent) => (
              <label key={parent.id} className="recipient-option">
                <input
                  type="checkbox"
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
                    {parent.student} · {languages[parent.language].name}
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
