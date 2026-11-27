"use client";
import { useState } from "react";
import { FileText, PenLine, Search } from "lucide-react";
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
  Select,
  StatusBadge,
} from "../ui/primitives";
import { classNames, formatTime } from "../../lib/format";
type HistoryItem = {
  id: string;
  title: string;
  classroom: string;
  status: string;
  source: "Backend demo" | "This browser";
  text?: string;
  date?: string;
  recipients?: number;
  editable?: boolean;
};
export default function History() {
  const { snapshot, workspace } = useWorkspace();
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState("all"),
    [selected, setSelected] = useState<HistoryItem | null>(null);
  const items: HistoryItem[] = [
    ...(workspace.draft.text && !workspace.review?.approvedAt
      ? [
          {
            id: "current-draft",
            title: workspace.draft.title || "Untitled draft",
            classroom: classNames(workspace.draft.classroomIds),
            status: "draft" as const,
            source: "This browser" as const,
            text: workspace.draft.text,
            editable: true,
          },
        ]
      : []),
    ...workspace.history.map((item) => ({
      id: item.id,
      title: item.title,
      classroom: classNames(item.classroomIds),
      status: "approved_demo" as const,
      source: "This browser" as const,
      text: item.text,
      date: item.approvedAt,
      recipients: item.recipientCount,
    })),
    ...(snapshot.summary?.announcements.map((item, index) => ({
      id: `backend-${index}`,
      title: item.title,
      classroom: item.classroom,
      status: item.status,
      source: "Backend demo" as const,
    })) ?? []),
  ];
  const filtered = items.filter(
    (item) =>
      item.title.toLowerCase().includes(query.toLowerCase()) &&
      (filter === "all" || item.status === filter),
  );
  return (
    <>
      <PageHeading
        eyebrow="Communication journal"
        title="Every update has a story."
        description="Revisit school announcements and the approval copies saved on this browser."
        action={
          <ButtonLink href="/studio">
            <PenLine size={16} aria-hidden="true" />
            New announcement
          </ButtonLink>
        }
      />
      <Notice>
        School summaries come from the backend. Drafts and demo approval copies
        are browser-only; approval does not mean an announcement was sent.
      </Notice>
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
            <option value="draft">Drafts</option>
            <option value="approved_demo">Demo approved</option>
            <option value="completed">Completed school examples</option>
            <option value="awaiting_verification">Needs verification</option>
            <option value="verified">Verified</option>
            <option value="scheduled">Scheduled</option>
            <option value="cancelled">Cancelled</option>
          </Select>
        </Field>
      </div>
      {filtered.length ? (
        <div className="table-surface">
          <table className="data-table">
            <caption className="sr-only">
              Announcement history with data source
            </caption>
            <thead>
              <tr>
                <th scope="col">Announcement</th>
                <th scope="col">Classroom</th>
                <th scope="col">Status</th>
                <th scope="col">Source</th>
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
                      <strong>{item.title}</strong>
                    </div>
                  </td>
                  <td data-label="Classroom">{item.classroom}</td>
                  <td data-label="Status">
                    <StatusBadge status={item.status} />
                  </td>
                  <td data-label="Source">
                    <span className="small-label">{item.source}</span>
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
        <EmptyState
          title="Nothing in this view yet"
          description="Try another filter, or compose a new announcement in the studio."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setQuery("");
                setFilter("all");
              }}
            >
              Reset filters
            </Button>
          }
        />
      )}
      <Dialog
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.title ?? "Announcement"}
        description={`${selected?.source ?? ""} · announcement details`}
      >
        {selected && (
          <>
            <dl className="detail-list">
              <div>
                <dt>Classroom</dt>
                <dd>{selected.classroom}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>
                  <StatusBadge status={selected.status} />
                </dd>
              </div>
              {selected.date && (
                <div>
                  <dt>Demo approved</dt>
                  <dd>{formatTime(selected.date)}</dd>
                </div>
              )}
              {selected.recipients !== undefined && (
                <div>
                  <dt>Preview recipients</dt>
                  <dd>{selected.recipients} fictional parents</dd>
                </div>
              )}
            </dl>
            {selected.text ? (
              <p className="original-announcement">{selected.text}</p>
            ) : (
              <Notice>
                The summary API provides a title, classroom and state. Full
                announcement details are pending API integration.
              </Notice>
            )}
            <div className="dialog-actions">
              {selected.editable ? (
                <ButtonLink href="/studio">Continue editing</ButtonLink>
              ) : (
                <Button onClick={() => setSelected(null)}>Done</Button>
              )}
            </div>
          </>
        )}
      </Dialog>
    </>
  );
}
