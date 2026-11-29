"use client";
import { previewCopy } from "../../lib/preview/config";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, PenLine, Search, Copy, Archive, X } from "lucide-react";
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
  Select,
  StatusBadge,
} from "../ui/primitives";
import { formatTime } from "../../lib/format";
import type { ApiAnnouncement } from "../../lib/api-types";
export default function History() {
  const {
    ready,
    busy,
    dirty,
    loadError,
    classrooms,
    announcements,
    refreshData,
    openAnnouncement,
    duplicateAnnouncement,
    archiveAnnouncement,
    cancelAnnouncement,
    notify,
  } = useWorkspace();
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState("all"),
    [archived, setArchived] = useState("active"),
    [selected, setSelected] = useState<ApiAnnouncement | null>(null),
    [confirmation, setConfirmation] = useState<{
      kind: "archive" | "cancel" | "duplicate" | "open";
      record: ApiAnnouncement;
    } | null>(null);
  const router = useRouter();
  if (!ready) return <PageSkeleton />;
  const classNames = (ids: string[]) =>
    ids
      .map(
        (id) =>
          classrooms.find((room) => room.id === id)?.name ??
          "Classroom unavailable",
      )
      .join(", ");
  const filtered = announcements.filter(
    (item) =>
      item.title.toLowerCase().includes(query.toLowerCase()) &&
      (filter === "all" || item.status === filter) &&
      (archived === "all" ||
        (archived === "archived" ? item.isArchived : !item.isArchived)),
  );
  async function open(record: ApiAnnouncement) {
    if (await openAnnouncement(record.id)) {
      setSelected(null);
      router.push(
        `${record.review || record.status === "completed" ? "/verification" : "/studio"}?id=${record.id}`,
      );
    }
  }
  async function confirm() {
    if (!confirmation) return;
    const { kind, record } = confirmation;
    let success = false;
    if (kind === "archive") success = await archiveAnnouncement(record.id);
    else if (kind === "cancel")
      success = await cancelAnnouncement(record.id, record.revision);
    else if (kind === "duplicate") {
      success = await duplicateAnnouncement(record.id);
      if (success) router.push("/studio");
    } else {
      await open(record);
      success = true;
    }
    if (success) {
      setConfirmation(null);
      setSelected(null);
    }
  }
  return (
    <>
      <PageHeading
        eyebrow="Communication journal"
        title="Every update has a story."
        description={previewCopy("Saved drafts, teacher approvals and completed announcements from the school database.")}
        action={
          <ButtonLink href="/studio">
            <PenLine size={16} aria-hidden="true" />
            Open announcement studio
          </ButtonLink>
        }
      />
      <Notice>{previewCopy(" All records below are persisted in PostgreSQL. Approving a revision does not dispatch calls. Duplicate a completed announcement to create a new draft while preserving its history. ")}</Notice>
      {loadError && (
        <Notice variant="warning" title="Announcement history unavailable">
          {loadError}
          <Button
            variant="secondary"
            onClick={() =>
              void refreshData().catch((error) =>
                notify(error.message, "warning"),
              )
            }
          >
            Retry loading
          </Button>
        </Notice>
      )}
      <div className="toolbar">
        <div className="search-field">
          <Search size={17} aria-hidden="true" />
          <label className="sr-only" htmlFor="history-search">
            Search announcements
          </label>
          <Input
            id="history-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search announcements…"
          />
        </div>
        <Field label="Status" htmlFor="history-status">
          <Select
            id="history-status"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            {[
              "draft",
              "processing",
              "review_required",
              "approved",
              "dispatching",
              "completed",
              "failed",
              "cancelled",
            ].map((status) => (
              <option key={status} value={status}>
                {status.replaceAll("_", " ")}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Archive" htmlFor="history-archive">
          <Select
            id="history-archive"
            value={archived}
            onChange={(e) => setArchived(e.target.value)}
          >
            <option value="active">Not archived</option>
            <option value="archived">Archived</option>
            <option value="all">All records</option>
          </Select>
        </Field>
      </div>
      {filtered.length ? (
        <div className="table-surface">
          <table className="data-table">
            <caption className="sr-only">
              Persisted announcement history
            </caption>
            <thead>
              <tr>
                <th scope="col">Announcement</th>
                <th scope="col">Classroom</th>
                <th scope="col">Status</th>
                <th scope="col">Saved</th>
                <th scope="col">
                  <span className="sr-only">Details</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id}>
                  <td data-label="Announcement">
                    <div className="person-cell">
                      <FileText size={18} aria-hidden="true" />
                      <span>
                        <strong>{item.title}</strong>
                        <small>
                          Revision {item.revision}
                          {item.isArchived ? " · Archived" : ""}
                        </small>
                      </span>
                    </div>
                  </td>
                  <td data-label="Classroom">
                    {classNames(item.classroomIds)}
                  </td>
                  <td data-label="Status">
                    <StatusBadge status={item.status} />
                  </td>
                  <td data-label="Saved">
                    {item.savedAt ? formatTime(item.savedAt) : "—"}
                  </td>
                  <td data-label="Details">
                    <Button
                      variant="ghost"
                      onClick={() => setSelected(item)}
                      aria-label={`View announcement ${item.title}`}
                    >
                      View details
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
            title="Nothing in this view yet"
            description="Try another filter or compose your first announcement in the studio."
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setQuery("");
                  setFilter("all");
                  setArchived("active");
                }}
              >
                Reset filters
              </Button>
            }
          />
        )
      )}
      <Dialog
        open={!!selected}
        onClose={() => !busy && setSelected(null)}
        title={selected?.title ?? "Announcement"}
        description="A saved school record. Historical communication remains preserved."
      >
        {selected && (
          <>
            <dl className="detail-list">
              <div>
                <dt>Classrooms</dt>
                <dd>{classNames(selected.classroomIds)}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>
                  <StatusBadge status={selected.status} />
                </dd>
              </div>
              <div>
                <dt>Revision</dt>
                <dd>{selected.revision}</dd>
              </div>
              <div>
                <dt>Eligible recipients</dt>
                <dd>{selected.recipientCount}</dd>
              </div>
              {selected.review?.approvedAt && (
                <div>
                  <dt>Teacher approved</dt>
                  <dd>{formatTime(selected.review.approvedAt)}</dd>
                </div>
              )}
            </dl>
            <p className="original-announcement" lang={selected.language}>
              {selected.text}
            </p>
            <div className="dialog-actions">
              {selected.status === "completed" && (
                <Button
                  disabled={busy}
                  onClick={() =>
                    dirty
                      ? setConfirmation({ kind: "open", record: selected })
                      : void open(selected)
                  }
                >
                  View languages & audio
                </Button>
              )}
              {!selected.isArchived &&
                !["completed", "cancelled", "dispatching"].includes(
                  selected.status,
                ) && (
                  <Button
                    disabled={busy}
                    onClick={() =>
                      dirty
                        ? setConfirmation({ kind: "open", record: selected })
                        : void open(selected)
                    }
                  >
                    {selected.status === "approved"
                      ? "View approval"
                      : selected.review
                        ? "Continue verification"
                        : "Open draft"}
                  </Button>
                )}
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() =>
                  dirty
                    ? setConfirmation({ kind: "duplicate", record: selected })
                    : void duplicateAnnouncement(selected.id).then(
                        (success) => {
                          if (success) {
                            setSelected(null);
                            router.push("/studio");
                          }
                        },
                      )
                }
              >
                <Copy size={15} aria-hidden="true" />
                Duplicate as draft
              </Button>
              {selected.status === "completed" && !selected.isArchived && (
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() =>
                    setConfirmation({ kind: "archive", record: selected })
                  }
                >
                  <Archive size={15} aria-hidden="true" />
                  Archive
                </Button>
              )}
              {!["completed", "cancelled", "dispatching"].includes(
                selected.status,
              ) &&
                !selected.isArchived && (
                  <Button
                    variant="danger"
                    disabled={busy}
                    onClick={() =>
                      setConfirmation({ kind: "cancel", record: selected })
                    }
                  >
                    <X size={15} aria-hidden="true" />
                    Cancel announcement
                  </Button>
                )}
            </div>
          </>
        )}
      </Dialog>
      <Dialog
        open={!!confirmation}
        onClose={() => !busy && setConfirmation(null)}
        title={
          confirmation?.kind === "archive"
            ? "Archive completed announcement?"
            : confirmation?.kind === "cancel"
              ? "Cancel this announcement?"
              : confirmation?.kind === "duplicate"
                ? "Duplicate this announcement?"
                : "Replace unsaved tab changes?"
        }
        description={
          confirmation?.kind === "archive"
            ? "The completed record and delivery history will be retained. It will move into the archived view."
            : confirmation?.kind === "cancel"
              ? "The announcement will enter the cancelled state. No calls will be placed."
              : confirmation?.kind === "duplicate"
                ? "A new draft copy will be created in the studio. Unsaved changes in this tab will be replaced. The original record is preserved."
                : previewCopy("Opening another announcement replaces the unsaved changes in this tab. Saved database records are preserved.")
        }
      >
        <div className="dialog-actions">
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => setConfirmation(null)}
          >
            Keep current view
          </Button>
          <Button disabled={busy} onClick={() => void confirm()}>
            {busy ? "Saving…" : "Confirm"}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
