"use client";
import { previewCopy } from "../../lib/preview/config";

import { useState, type FormEvent } from "react";
import {
  Archive,
  ArrowRight,
  BookOpen,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";
import { apiRequest } from "../../lib/api-client";
import type { ApiClassroom } from "../../lib/api-types";
import { languages } from "../../lib/demo-data";
import { useWorkspace } from "../workspace-provider";
import {
  Button,
  ButtonLink,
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

type ClassroomForm = { name: string; academicYear: string; room: string };
const emptyForm = (): ClassroomForm => ({
  name: "",
  academicYear: "2026-27",
  room: "",
});
const message = (error: unknown) =>
  error instanceof Error
    ? error.message
    : "The classroom could not be saved. Please try again.";

export default function Classrooms() {
  const { classrooms, parents, ready, loadError, notify, refreshData } =
    useWorkspace();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("active");
  const [selected, setSelected] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<ApiClassroom | null>(null);
  const [form, setForm] = useState<ClassroomForm>(emptyForm);
  const [archiveTarget, setArchiveTarget] = useState<ApiClassroom | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const classroom = classrooms.find((room) => room.id === selected);
  const enrolled = parents.filter((parent) =>
    parent.classroomIds.includes(selected ?? ""),
  );
  const filtered = classrooms.filter(
    (room) =>
      `${room.name} ${room.room} ${room.academicYear}`
        .toLowerCase()
        .includes(query.toLowerCase()) &&
      (status === "all" || room.isArchived === (status === "archived")),
  );

  function openEditor(room?: ApiClassroom) {
    setSelected(null);
    setEditing(room ?? null);
    setForm(
      room
        ? { name: room.name, academicYear: room.academicYear, room: room.room }
        : emptyForm(),
    );
    setError(null);
    setEditorOpen(true);
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    if (!form.name.trim() || !form.academicYear.trim()) {
      setError("A classroom name and academic year are required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await apiRequest<ApiClassroom>(
        editing ? `/classrooms/${editing.id}` : "/classrooms",
        {
          method: editing ? "PATCH" : "POST",
          body: JSON.stringify({
            name: form.name.trim(),
            academicYear: form.academicYear.trim(),
            room: form.room.trim(),
          }),
        },
      );
      setEditorOpen(false);
      notify(
        editing
          ? previewCopy("Classroom changes saved to the school database.")
          : previewCopy("Classroom created in the school database."),
      );
      await refreshData().catch((failure) => {
        notify(
          `The classroom change was saved, but the directory could not refresh. Reload this page before making another change. ${message(failure)}`,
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
  async function archive() {
    if (!archiveTarget || saving) return;
    setSaving(true);
    setError(null);
    try {
      await apiRequest<ApiClassroom>(
        `/classrooms/${archiveTarget.id}/archive`,
        { method: "POST", body: JSON.stringify({}) },
      );
      setArchiveTarget(null);
      notify(
        "Classroom archived. Its parent enrollments and communication history are preserved.",
      );
      await refreshData().catch((failure) => {
        notify(
          `The classroom change was saved, but the directory could not refresh. Reload this page before making another change. ${message(failure)}`,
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
        title="A place for every classroom."
        description="Find a class, understand its families, and start a thoughtful update."
        action={
          <Button variant="secondary" onClick={() => openEditor()}>
            <Plus size={17} aria-hidden="true" />
            Add classroom
          </Button>
        }
      />
      <Notice title="Demonstration school records">{previewCopy(" Classrooms and enrollments are stored in PostgreSQL. Changes persist after a refresh or container restart. This teacher session is for demonstration access only. ")}</Notice>
      {loadError && (
        <Notice variant="warning" title="The roster could not be loaded">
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
      <div className="toolbar">
        <div className="search-field">
          <Search size={17} aria-hidden="true" />
          <label className="sr-only" htmlFor="classroom-search">
            Search classrooms
          </label>
          <Input
            id="classroom-search"
            placeholder="Search classrooms…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <Field label="Classroom status" htmlFor="classroom-status">
          <Select
            id="classroom-status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="active">Active classrooms</option>
            <option value="archived">Archived classrooms</option>
            <option value="all">All classrooms</option>
          </Select>
        </Field>
        <PreviewLabel>
          {filtered.length} of {classrooms.length} {previewCopy("database")} classrooms
        </PreviewLabel>
      </div>
      {filtered.length ? (
        <div className="classroom-grid">
          {filtered.map((room) => {
            const group = parents.filter((parent) =>
              parent.classroomIds.includes(room.id),
            );
            const spokenLanguages = [
              ...new Set(group.map((parent) => parent.language)),
            ];
            return (
              <section className="classroom-card" key={room.id}>
                <div className="classroom-card-top">
                  <span className="classroom-symbol symbol-sage">
                    <BookOpen size={22} aria-hidden="true" />
                  </span>
                  <span className="small-label">
                    {room.isArchived ? "Archived" : room.academicYear}
                  </span>
                </div>
                <h2>{room.name}</h2>
                <p>{room.room || "Location not set"} · Demonstration teacher</p>
                <div className="classroom-card-meta">
                  <span>
                    <Users size={15} aria-hidden="true" />
                    {group.length} {group.length === 1 ? "parent" : "parents"}
                  </span>
                  <span>
                    {spokenLanguages.length}{" "}
                    {spokenLanguages.length === 1 ? "language" : "languages"}
                  </span>
                </div>
                <div className="classroom-languages">
                  {spokenLanguages.length ? (
                    spokenLanguages.map((code) => (
                      <span key={code} lang={code}>
                        {languages[code].native}
                      </span>
                    ))
                  ) : (
                    <span>No enrolled parents yet</span>
                  )}
                </div>
                <div className="classroom-card-actions">
                  <Button variant="ghost" onClick={() => setSelected(room.id)}>
                    View classroom <ArrowRight size={15} aria-hidden="true" />
                  </Button>
                  {!room.isArchived && (
                    <ButtonLink
                      href={`/studio?classroom=${room.id}`}
                      variant="secondary"
                    >
                      Compose
                    </ButtonLink>
                  )}
                </div>
                {!room.isArchived && (
                  <div className="button-group">
                    <Button
                      variant="ghost"
                      onClick={() => openEditor(room)}
                      aria-label={`Edit ${room.name}`}
                    >
                      <Pencil size={14} aria-hidden="true" />
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setError(null);
                        setArchiveTarget(room);
                      }}
                      aria-label={`Archive ${room.name}`}
                    >
                      <Archive size={14} aria-hidden="true" />
                      Archive
                    </Button>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        !loadError && (
          <EmptyState
            title={
              classrooms.length
                ? "No classrooms match"
                : "Your first classroom starts here"
            }
            description={
              classrooms.length
                ? "Try another search or choose a different classroom status."
                : "Add a classroom, then assign parents from the parent directory."
            }
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setQuery("");
                  setStatus("all");
                }}
              >
                Reset filters
              </Button>
            }
          />
        )
      )}
      <Dialog
        open={!!classroom}
        onClose={() => setSelected(null)}
        title={classroom?.name ?? "Classroom"}
        description="Persisted demonstration classroom and enrolled parent records."
      >
        {classroom && (
          <>
            <dl className="detail-list">
              <div>
                <dt>Location</dt>
                <dd>{classroom.room || "Not set"}</dd>
              </div>
              <div>
                <dt>Academic year</dt>
                <dd>{classroom.academicYear}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>
                  {classroom.isArchived
                    ? "Archived · unavailable for new announcements"
                    : "Active"}
                </dd>
              </div>
              <div>
                <dt>Parent profiles</dt>
                <dd>{enrolled.length}</dd>
              </div>
            </dl>
            {enrolled.length ? (
              <div className="compact-roster">
                {enrolled.map((parent) => (
                  <div key={parent.id}>
                    <span>
                      <strong>{parent.studentName}</strong>
                      <small>
                        {parent.name} · {languages[parent.language].name}
                      </small>
                    </span>
                    {parent.consent === "revoked" ? (
                      <span className="status status-red">Opted out</span>
                    ) : (
                      <StatusBadge status={parent.consent} />
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted">
                No parents are enrolled in this classroom yet.
              </p>
            )}
            <div className="dialog-actions">
              {!classroom.isArchived && (
                <>
                  <Button
                    variant="secondary"
                    onClick={() => openEditor(classroom)}
                  >
                    Edit classroom
                  </Button>
                  <ButtonLink href={`/studio?classroom=${classroom.id}`}>
                    Compose for this class
                  </ButtonLink>
                </>
              )}
              <Button variant="ghost" onClick={() => setSelected(null)}>
                Done
              </Button>
            </div>
          </>
        )}
      </Dialog>
      <Dialog
        open={editorOpen}
        onClose={() => {
          if (!saving) setEditorOpen(false);
        }}
        title={editing ? "Edit classroom" : "Add a classroom"}
        description={previewCopy("Save this classroom to the demonstration school database.")}
      >
        <form onSubmit={save}>
          {error && (
            <div role="alert">
              <Notice variant="warning">{error}</Notice>
            </div>
          )}
          <div className="stack">
            <Field label="Classroom name" htmlFor="classroom-name" required>
              <Input
                id="classroom-name"
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
                maxLength={80}
                required
                disabled={saving}
                placeholder="For example, Grade 4 · A"
              />
            </Field>
            <div className="field-grid">
              <Field label="Academic year" htmlFor="classroom-year" required>
                <Input
                  id="classroom-year"
                  value={form.academicYear}
                  onChange={(event) =>
                    setForm({ ...form, academicYear: event.target.value })
                  }
                  maxLength={20}
                  required
                  disabled={saving}
                />
              </Field>
              <Field label="Room or location" htmlFor="classroom-room">
                <Input
                  id="classroom-room"
                  value={form.room}
                  onChange={(event) =>
                    setForm({ ...form, room: event.target.value })
                  }
                  maxLength={80}
                  disabled={saving}
                  placeholder="Optional"
                />
              </Field>
            </div>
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
              {saving ? "Saving classroom…" : "Save classroom"}
            </Button>
          </div>
        </form>
      </Dialog>
      <Dialog
        open={!!archiveTarget}
        onClose={() => {
          if (!saving) setArchiveTarget(null);
        }}
        title={`Archive ${archiveTarget?.name ?? "classroom"}?`}
        description="This removes the classroom from active selection for new announcements. Enrolled parents and previous communication records are preserved."
      >
        {error && (
          <div role="alert">
            <Notice variant="warning">{error}</Notice>
          </div>
        )}
        <div className="dialog-actions">
          <Button
            variant="secondary"
            onClick={() => setArchiveTarget(null)}
            disabled={saving}
          >
            Keep classroom active
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              void archive();
            }}
            disabled={saving}
          >
            {saving ? "Archiving…" : "Archive classroom"}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
