"use client";
import { previewCopy } from "../../lib/preview/config";

import { useState, type FormEvent } from "react";
import { Pencil, Plus, RefreshCw, Search, UserRound } from "lucide-react";
import { apiRequest } from "../../lib/api-client";
import type { ApiParent } from "../../lib/api-types";
import type { Language } from "../../lib/types";
import { languages } from "../../lib/demo-data";
import { useWorkspace } from "../workspace-provider";
import {
  Button,
  Dialog,
  EmptyState,
  Field,
  Input,
  Notice,
  PageHeading,
  PageSkeleton,
  PreviewLabel,
  Select,
  StatusBadge,
} from "../ui/primitives";

type ParentForm = {
  name: string;
  studentName: string;
  language: Language;
  consent: "unknown" | "granted" | "revoked";
  consentSource: string;
  classroomIds: string[];
};
const emptyForm = (): ParentForm => ({
  name: "",
  studentName: "",
  language: "en",
  consent: "unknown",
  consentSource: "",
  classroomIds: [],
});
const message = (error: unknown) =>
  error instanceof Error
    ? error.message
    : "The parent profile could not be saved. Please try again.";

export default function Parents() {
  const { classrooms, parents, ready, loadError, notify, refreshData } =
    useWorkspace();
  const [query, setQuery] = useState(""),
    [classroomFilter, setClassroomFilter] = useState("all"),
    [languageFilter, setLanguageFilter] = useState("all"),
    [consentFilter, setConsentFilter] = useState("all");
  const [selected, setSelected] = useState<string | null>(null),
    [editorOpen, setEditorOpen] = useState(false),
    [editing, setEditing] = useState<ApiParent | null>(null);
  const [form, setForm] = useState<ParentForm>(emptyForm),
    [saving, setSaving] = useState(false),
    [error, setError] = useState<string | null>(null);
  const filtered = parents.filter(
    (parent) =>
      `${parent.name} ${parent.studentName}`
        .toLowerCase()
        .includes(query.toLowerCase()) &&
      (classroomFilter === "all" ||
        parent.classroomIds.includes(classroomFilter)) &&
      (languageFilter === "all" || parent.language === languageFilter) &&
      (consentFilter === "all" || parent.consent === consentFilter),
  );
  const parent = parents.find((item) => item.id === selected);
  const classNames = (ids: string[]) =>
    ids
      .map(
        (id) =>
          classrooms.find((room) => room.id === id)?.name ??
          "Unknown classroom",
      )
      .join(", ") || "Not enrolled";
  function clear() {
    setQuery("");
    setClassroomFilter("all");
    setLanguageFilter("all");
    setConsentFilter("all");
  }
  function openEditor(profile?: ApiParent) {
    setSelected(null);
    setEditing(profile ?? null);
    setForm(
      profile
        ? {
            name: profile.name,
            studentName: profile.studentName,
            language: profile.language,
            consent: profile.consent,
            consentSource: profile.consentSource ?? "",
            classroomIds: [...profile.classroomIds],
          }
        : emptyForm(),
    );
    setError(null);
    setEditorOpen(true);
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    if (!form.name.trim() || !form.studentName.trim()) {
      setError("A parent name and student name are required.");
      return;
    }
    if (form.consent === "granted" && !form.consentSource.trim()) {
      setError(
        "Record how demonstration consent was confirmed before marking it granted.",
      );
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await apiRequest<ApiParent>(
        editing ? `/parents/${editing.id}` : "/parents",
        {
          method: editing ? "PATCH" : "POST",
          body: JSON.stringify({
            ...form,
            name: form.name.trim(),
            studentName: form.studentName.trim(),
            consentSource: form.consentSource.trim(),
          }),
        },
      );
      setEditorOpen(false);
      notify(
        editing
          ? previewCopy("Parent profile and classroom assignments saved to the school database.")
          : previewCopy("Demonstration parent profile created in the school database."),
      );
      await refreshData().catch((failure) => {
        notify(
          `The parent profile was saved, but the directory could not refresh. Reload this page before making another change. ${message(failure)}`,
          "warning",
        );
      });
    } catch (failure) {
      const detail = message(failure);
      setError(detail);
      notify(detail, "warning");
    } finally {
      setSaving(false);
    }
  }
  if (!ready) return <PageSkeleton />;
  return (
    <>
      <PageHeading
        eyebrow="School workspace"
        title="Know the families you’re speaking to."
        description="Language, classroom and consent. The details that make communication personal."
        action={
          <Button variant="secondary" onClick={() => openEditor()}>
            <Plus size={17} aria-hidden="true" />
            Add parent
          </Button>
        }
      />
      <Notice title="Demonstration parent directory">{previewCopy(" Profiles, language choices, consent and enrollments are stored in PostgreSQL. Use fictional names only. Demonstration contacts have no dialable phone number. ")}</Notice>
      {loadError && (
        <Notice
          variant="warning"
          title="The parent directory could not be loaded"
        >
          {loadError}
          <Button
            variant="ghost"
            onClick={() => {
              void refreshData().catch((failure) =>
                notify(message(failure), "warning"),
              );
            }}
          >
            <RefreshCw size={15} aria-hidden="true" />
            Retry loading
          </Button>
        </Notice>
      )}
      <div className="toolbar toolbar-filters">
        <div className="search-field">
          <Search size={17} aria-hidden="true" />
          <label className="sr-only" htmlFor="parent-search">
            Search parent or student
          </label>
          <Input
            id="parent-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search parent or student…"
          />
        </div>
        <Field label="Classroom" htmlFor="parent-classroom">
          <Select
            id="parent-classroom"
            value={classroomFilter}
            onChange={(event) => setClassroomFilter(event.target.value)}
          >
            <option value="all">All classrooms</option>
            {classrooms.map((room) => (
              <option key={room.id} value={room.id}>
                {room.name}
                {room.isArchived ? " (archived)" : ""}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Language" htmlFor="parent-language">
          <Select
            id="parent-language"
            value={languageFilter}
            onChange={(event) => setLanguageFilter(event.target.value)}
          >
            <option value="all">All languages</option>
            {Object.entries(languages).map(([code, language]) => (
              <option value={code} key={code}>
                {language.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Consent" htmlFor="parent-consent">
          <Select
            id="parent-consent"
            value={consentFilter}
            onChange={(event) => setConsentFilter(event.target.value)}
          >
            <option value="all">All consent states</option>
            <option value="granted">Granted</option>
            <option value="unknown">Unknown</option>
            <option value="revoked">Opted out</option>
          </Select>
        </Field>
      </div>
      <div className="table-header">
        <p>
          {filtered.length} of {parents.length} profiles
        </p>
        <PreviewLabel>{previewCopy("PostgreSQL demonstration records")}</PreviewLabel>
      </div>
      {filtered.length ? (
        <div className="table-surface">
          <table className="data-table">
            <caption className="sr-only">
              Persisted demonstration parent directory
            </caption>
            <thead>
              <tr>
                <th scope="col">Parent & student</th>
                <th scope="col">Classrooms</th>
                <th scope="col">Language</th>
                <th scope="col">Consent</th>
                <th scope="col">
                  <span className="sr-only">Profile</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((profile) => (
                <tr key={profile.id}>
                  <td data-label="Parent & student">
                    <div className="person-cell">
                      <span className="person-avatar">
                        <UserRound size={17} aria-hidden="true" />
                      </span>
                      <span>
                        <strong>{profile.name}</strong>
                        <small>{profile.studentName}</small>
                      </span>
                    </div>
                  </td>
                  <td data-label="Classrooms">
                    {classNames(profile.classroomIds)}
                  </td>
                  <td data-label="Language">
                    {languages[profile.language].name}
                  </td>
                  <td data-label="Consent">
                    {profile.consent === "revoked" ? (
                      <span className="status status-red">Opted out</span>
                    ) : (
                      <StatusBadge status={profile.consent} />
                    )}
                  </td>
                  <td data-label="Profile">
                    <Button
                      variant="ghost"
                      onClick={() => setSelected(profile.id)}
                      aria-label={`View ${profile.name}`}
                    >
                      View profile
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        !loadError && (
          <EmptyState
            title={
              parents.length
                ? "No families match these filters"
                : "No parent profiles yet"
            }
            description={
              parents.length
                ? "Try another language, classroom, consent state, or search term."
                : "Add a fictional demonstration parent and assign a classroom to begin."
            }
            action={
              <Button variant="secondary" onClick={clear}>
                Clear all filters
              </Button>
            }
          />
        )
      )}
      <Dialog
        open={!!parent}
        onClose={() => setSelected(null)}
        title={parent?.name ?? "Parent profile"}
        description="Persisted demonstration profile. No real calls can be placed."
      >
        {parent && (
          <>
            <dl className="detail-list">
              <div>
                <dt>Student</dt>
                <dd>{parent.studentName}</dd>
              </div>
              <div>
                <dt>Classrooms</dt>
                <dd>{classNames(parent.classroomIds)}</dd>
              </div>
              <div>
                <dt>Preferred language</dt>
                <dd>
                  {languages[parent.language].native} ·{" "}
                  {languages[parent.language].name}
                </dd>
              </div>
              <div>
                <dt>Contact reference</dt>
                <dd>
                  <code>{parent.contactReference}</code>
                </dd>
              </div>
              <div>
                <dt>Phone number</dt>
                <dd>None · non-dialable demonstration</dd>
              </div>
              <div>
                <dt>Consent</dt>
                <dd>
                  {parent.consent === "revoked" ? (
                    <span className="status status-red">Opted out</span>
                  ) : (
                    <StatusBadge status={parent.consent} />
                  )}
                </dd>
              </div>
              <div>
                <dt>Consent source</dt>
                <dd>{parent.consentSource || "Not recorded"}</dd>
              </div>
            </dl>
            <Notice variant={parent.consent === "granted" ? "info" : "warning"}>
              {parent.consent === "granted"
                ? "Demonstration consent is recorded. Delivery remains disabled in this phase."
                : "This parent is ineligible for outbound delivery. Granting consent requires recorded evidence."}
            </Notice>
            <div className="dialog-actions">
              <Button variant="secondary" onClick={() => openEditor(parent)}>
                <Pencil size={15} aria-hidden="true" />
                Edit parent
              </Button>
              <Button onClick={() => setSelected(null)}>Done</Button>
            </div>
          </>
        )}
      </Dialog>
      <Dialog
        open={editorOpen}
        onClose={() => {
          if (!saving) setEditorOpen(false);
        }}
        title={editing ? "Edit parent profile" : "Add a demonstration parent"}
        description="Use fictional demonstration details. No phone number is collected."
      >
        <form onSubmit={save}>
          {error && (
            <div role="alert">
              <Notice variant="warning">{error}</Notice>
            </div>
          )}
          <div className="stack">
            <div className="field-grid">
              <Field label="Parent name" htmlFor="edit-parent-name" required>
                <Input
                  id="edit-parent-name"
                  value={form.name}
                  onChange={(event) =>
                    setForm({ ...form, name: event.target.value })
                  }
                  maxLength={120}
                  disabled={saving}
                  required
                />
              </Field>
              <Field label="Student name" htmlFor="edit-student-name" required>
                <Input
                  id="edit-student-name"
                  value={form.studentName}
                  onChange={(event) =>
                    setForm({ ...form, studentName: event.target.value })
                  }
                  maxLength={120}
                  disabled={saving}
                  required
                />
              </Field>
            </div>
            <div className="field-grid">
              <Field
                label="Communication language"
                htmlFor="edit-parent-language"
              >
                <Select
                  id="edit-parent-language"
                  value={form.language}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      language: event.target.value as Language,
                    })
                  }
                  disabled={saving}
                >
                  {Object.entries(languages).map(([code, language]) => (
                    <option value={code} key={code}>
                      {language.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Consent status" htmlFor="edit-parent-consent">
                <Select
                  id="edit-parent-consent"
                  value={form.consent}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      consent: event.target.value as ParentForm["consent"],
                    })
                  }
                  disabled={saving}
                >
                  <option value="unknown">Unknown · not eligible</option>
                  <option value="granted">Granted</option>
                  <option value="revoked">Opted out · not eligible</option>
                </Select>
              </Field>
            </div>
            <Field
              label="Consent evidence / source"
              htmlFor="edit-consent-source"
              required={form.consent === "granted"}
              hint="Record the fictional consent source. Opted-out and unknown-consent parents are excluded from outbound jobs."
            >
              <Input
                id="edit-consent-source"
                value={form.consentSource}
                onChange={(event) =>
                  setForm({ ...form, consentSource: event.target.value })
                }
                maxLength={200}
                disabled={saving}
                required={form.consent === "granted"}
                aria-describedby="edit-consent-source-hint"
                placeholder="For example, fictional consent recorded by demo teacher"
              />
            </Field>
            <fieldset className="classroom-selector">
              <legend>Classroom assignments</legend>
              {classrooms
                .filter(
                  (room) =>
                    !room.isArchived || form.classroomIds.includes(room.id),
                )
                .map((room) => (
                  <label
                    className={`classroom-option ${form.classroomIds.includes(room.id) ? "selected" : ""}`}
                    key={room.id}
                  >
                    <input
                      type="checkbox"
                      checked={form.classroomIds.includes(room.id)}
                      disabled={saving || room.isArchived}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          classroomIds: event.target.checked
                            ? [...form.classroomIds, room.id]
                            : form.classroomIds.filter((id) => id !== room.id),
                        })
                      }
                    />
                    <span>
                      {room.name}
                      <small>
                        {room.isArchived
                          ? "Archived · existing enrollment preserved"
                          : room.academicYear}
                      </small>
                    </span>
                  </label>
                ))}
              {classrooms.every((room) => room.isArchived) && (
                <p className="field-hint">
                  Create an active classroom to add a new assignment. A parent
                  profile can be saved without enrollment.
                </p>
              )}
            </fieldset>
          </div>
          <div className="dialog-actions">
            <Button
              variant="secondary"
              onClick={() => setEditorOpen(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving parent…" : "Save parent"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
