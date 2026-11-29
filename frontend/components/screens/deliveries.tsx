"use client";
import { previewCopy } from "../../lib/preview/config";
import { useEffect, useState } from "react";
import { Download, RefreshCw } from "lucide-react";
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
import { apiRequest } from "../../lib/api-client";
import type { ApiDelivery } from "../../lib/api-types";
import { modeLabels, csvCell, type ActivityMode } from "../../lib/analytics";
import { useDeliveryFeed } from "../use-delivery-feed";
import { useWorkspace } from "../workspace-provider";
import DispatchControls from "../dispatch-controls";
import DeliveryProgress from "../delivery-progress";
import { languages } from "../../lib/demo-data";
import { formatTime } from "../../lib/format";
export default function Deliveries({ initialId = "" }: { initialId?: string }) {
  const { announcements, classrooms, notify } = useWorkspace();
  const [mode, setMode] = useState<ActivityMode>("simulation"),
    [announcementId, setAnnouncementId] = useState(initialId);
  const { records, summary, loading, error, refresh } = useDeliveryFeed(
    announcementId,
    true,
    mode,
  );
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState("all"),
    [classroom, setClassroom] = useState(""),
    [language, setLanguage] = useState("");
  const [selected, setSelected] = useState<ApiDelivery | null>(null),
    [actionError, setActionError] = useState(""),
    [busy, setBusy] = useState(false),
    [opening, setOpening] = useState("");
  const announcement = announcements.find(
    (row) => row.id === selected?.announcementId,
  );
  useEffect(() => {
    if (!selected) return;
    let active = true,
      pending = false;
    const controller = new AbortController();
    async function load() {
      if (pending) return;
      pending = true;
      try {
        const row = await apiRequest<ApiDelivery>(
          `/deliveries/${selected!.id}`,
          {
            signal: AbortSignal.any([
              controller.signal,
              AbortSignal.timeout(10000),
            ]),
          },
        );
        if (active) setSelected(row);
      } catch (reason) {
        if (active)
          setActionError(
            reason instanceof Error
              ? reason.message
              : "Timeline could not refresh.",
          );
      } finally {
        pending = false;
      }
    }
    const timer = setInterval(() => void load(), 2000);
    return () => {
      active = false;
      controller.abort();
      clearInterval(timer);
    };
  }, [selected?.id]);
  const filtered = records.filter(
    (row) =>
      `${row.parentName} ${row.announcementTitle}`
        .toLowerCase()
        .includes(query.toLowerCase()) &&
      (!language || row.language === language) &&
      (!classroom ||
        announcements
          .find((item) => item.id === row.announcementId)
          ?.classroomIds.includes(classroom)) &&
      (filter === "all" ||
        (filter === "followup"
          ? row.response !== "acknowledged" && row.call !== "cancelled"
          : row.call === filter || row.response === filter)),
  );
  function resetFilters() {
    setQuery("");
    setFilter("all");
    setClassroom("");
    setLanguage("");
    setAnnouncementId("");
  }
  async function retry() {
    if (!selected?.attempt || busy) return;
    setBusy(true);
    setActionError("");
    try {
      await apiRequest(`/deliveries/${selected.id}/retry`, {
        method: "POST",
        body: JSON.stringify({ attemptId: selected.attempt.id }),
      });
      setSelected(null);
      refresh();
      notify(
        "A controlled retry was queued. Current consent and approval will be checked again.",
      );
    } catch (reason) {
      setActionError(
        reason instanceof Error ? reason.message : "Retry could not be queued.",
      );
    } finally {
      setBusy(false);
    }
  }
  function exportCsv() {
    const rows = [
      [
        "Activity source",
        "Parent",
        "Announcement",
        "Revision",
        "Language",
        "Call",
        "Response",
        "Callback requested",
      ],
      ...filtered.map((row) => [
        row.mode,
        row.parentName,
        row.announcementTitle,
        String(row.revision),
        row.language,
        row.call,
        row.response,
        String(row.callbackRequested),
      ]),
    ];
    const url = URL.createObjectURL(
      new Blob(
        ["\ufeff" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n")],
        { type: "text/csv;charset=utf-8" },
      ),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `audire-${mode}-deliveries.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify(
      `Exported ${filtered.length} filtered ${modeLabels[mode].toLowerCase()} records.`,
    );
  }
  return (
    <>
      <PageHeading
        eyebrow="Delivery & understanding"
        title="A call connects. A response confirms."
        description="Find who heard a notice, who acknowledged it and who needs a follow-up."
        action={
          <Button variant="secondary" disabled={loading} onClick={refresh}>
            <RefreshCw size={16} aria-hidden="true" /> Refresh records
          </Button>
        }
      />
      <DispatchControls initialId={initialId} onQueued={refresh} />
      <div className="tracker-filters">
        <Field label="Activity source" htmlFor="tracker-mode">
          <Select
            id="tracker-mode"
            value={mode}
            onChange={(e) => {
              setMode(e.target.value as ActivityMode);
              setSelected(null);
            }}
          >
            {Object.entries(modeLabels).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Announcement" htmlFor="tracker-announcement">
          <Select
            id="tracker-announcement"
            value={announcementId}
            onChange={(e) => setAnnouncementId(e.target.value)}
          >
            <option value="">All announcements</option>
            {announcements.map((row) => (
              <option key={row.id} value={row.id}>
                {row.title}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Classroom targeting" htmlFor="tracker-classroom">
          <Select
            id="tracker-classroom"
            value={classroom}
            onChange={(e) => setClassroom(e.target.value)}
          >
            <option value="">All targeted classrooms</option>
            {classrooms.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name}
                {row.isArchived ? " · archived" : ""}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <div className="source-strip">
        <strong>{modeLabels[mode]}</strong>
        <span>
          {mode === "live"
            ? "Live-provider records only. No simulation or fixture activity is included."
            : "Fictional demonstration activity. No real parent calls."}
        </span>
      </div>
      <DeliveryProgress summary={summary} error={error} />
      <p className="field-hint">
        Progress above uses the activity source and announcement scope. The
        directory filters below refine rows and CSV export only.
      </p>
      {actionError && !selected && (
        <Notice variant="warning">{actionError}</Notice>
      )}
      <div className="tracker-filters">
        <Field label="Search parent or announcement" htmlFor="delivery-search">
          <Input
            id="delivery-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search saved records…"
          />
        </Field>
        <Field label="Language" htmlFor="delivery-language">
          <Select
            id="delivery-language"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            <option value="">All languages</option>
            {Object.entries(languages).map(([code, item]) => (
              <option key={code} value={code}>
                {item.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Call or response status" htmlFor="delivery-status">
          <Select
            id="delivery-status"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="followup">
              Unacknowledged · follow-up candidates
            </option>
            {[
              "pending",
              "dialling",
              "ringing",
              "answered",
              "no_answer",
              "declined",
              "failed",
              "cancelled",
              "acknowledged",
              "callback_requested",
            ].map((state) => (
              <option key={state} value={state}>
                {state.replaceAll("_", " ")}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <div className="table-header">
        <p>
          {loading
            ? "Loading deliveries…"
            : `${filtered.length} of ${records.length} ${modeLabels[mode].toLowerCase()} records`}
        </p>
        <div className="button-group">
          <Button variant="ghost" onClick={resetFilters}>
            Reset filters
          </Button>
          <Button
            variant="secondary"
            disabled={loading || !filtered.length}
            onClick={exportCsv}
          >
            <Download size={16} aria-hidden="true" /> Export filtered CSV
          </Button>
        </div>
      </div>
      {loading ? (
        <PageSkeleton />
      ) : filtered.length ? (
        <div className="table-surface">
          <table className="data-table">
            <caption className="sr-only">
              {modeLabels[mode]}: call status and parent response are
              independent
            </caption>
            <thead>
              <tr>
                <th scope="col">Parent & announcement</th>
                <th scope="col">Language</th>
                <th scope="col">Call status</th>
                <th scope="col">Parent response</th>
                <th scope="col">
                  <span className="sr-only">Details</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id}>
                  <td data-label="Parent & announcement">
                    <strong>{row.parentName}</strong>
                    <small className="cell-detail">
                      {row.announcementTitle} · revision {row.revision}
                    </small>
                  </td>
                  <td data-label="Language">{languages[row.language].name}</td>
                  <td data-label="Call status">
                    <StatusBadge status={row.call} />
                  </td>
                  <td data-label="Parent response">
                    <StatusBadge status={row.response} />
                  </td>
                  <td data-label="Details">
                    <Button
                      variant="ghost"
                      disabled={!!opening && opening !== row.id}
                      aria-label={`View delivery for ${row.parentName}`}
                      onClick={async () => {
                        if (opening) return;
                        setOpening(row.id);
                        setActionError("");
                        try {
                          setSelected(
                            await apiRequest<ApiDelivery>(
                              `/deliveries/${row.id}`,
                            ),
                          );
                        } catch (reason) {
                          setActionError(
                            reason instanceof Error
                              ? reason.message
                              : "Details unavailable.",
                          );
                        } finally {
                          setOpening("");
                        }
                      }}
                    >
                      {opening === row.id ? "Loading…" : "View details"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          title={
            error ? "Delivery data unavailable" : "No records match this view"
          }
          description={
            error
              ? "Retry the service; no placeholder records are shown."
              : "Try another activity source or reset filters. Queue an approved sample for simulated calls."
          }
          action={
            <Button
              variant="secondary"
              onClick={error ? refresh : resetFilters}
            >
              {error ? "Try again" : "Reset filters"}
            </Button>
          }
        />
      )}
      <Dialog
        open={!!selected}
        onClose={() => !busy && setSelected(null)}
        title="Delivery evidence & follow-up"
        description={previewCopy("A connected call is not an acknowledgement. This timeline shows saved backend events.")}
      >
        {selected && (
          <>
            {actionError && <Notice variant="warning">{actionError}</Notice>}
            <div className="source-strip">
              <strong>{modeLabels[selected.mode]}</strong>
              <span>{selected.detail}</span>
            </div>
            <dl className="detail-list">
              <div>
                <dt>Parent</dt>
                <dd>
                  {selected.parentName} · {languages[selected.language].name}
                </dd>
              </div>
              <div>
                <dt>Announcement</dt>
                <dd>
                  {selected.announcementTitle} · revision {selected.revision}
                </dd>
              </div>
              <div>
                <dt>Call</dt>
                <dd>
                  <StatusBadge status={selected.call} />
                </dd>
              </div>
              <div>
                <dt>Response</dt>
                <dd>
                  <StatusBadge status={selected.response} />
                </dd>
              </div>
            </dl>
            <details>
              <summary>Announcement and delivered language text</summary>
              <p className="dialog-source">
                {announcement?.text ?? "Original source unavailable."}
              </p>
              <p className="dialog-source" lang={selected.language}>
                {selected.text ?? "No saved language text."}
              </p>
            </details>
            <h3>Call attempts</h3>
            {selected.attempts?.map((attempt) => (
              <p key={attempt.id}>
                Attempt {attempt.number}: <StatusBadge status={attempt.state} />{" "}
                · {attempt.repeatCount} repeat requests
                {attempt.answeredAt
                  ? ` · answered ${formatTime(attempt.answeredAt)}`
                  : " · not answered"}
              </p>
            ))}
            <h3>Event timeline</h3>
            {selected.events?.length ? (
              <ol className="event-timeline">
                {[...selected.events].reverse().map((item) => (
                  <li key={item.id}>
                    <strong>{item.action.replaceAll("_", " ")}</strong> ·{" "}
                    {item.accepted ? "applied" : `ignored: ${item.reason}`}
                    <time dateTime={item.createdAt}>
                      {formatTime(item.createdAt)}
                    </time>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="muted">
                No recorded call events. Historical fixture attempts are shown
                above.
              </p>
            )}
            <Notice title="Next action">
              {selected.response === "acknowledged"
                ? "Acknowledgement is saved. No redial is needed."
                : selected.callbackRequested
                  ? "A callback was requested. Arrange follow-up separately; no automatic teacher callback is placed."
                  : selected.canRetry
                    ? "Queue a bounded retry if appropriate. Current consent and approval will be checked."
                    : "Wait for the active call, or inspect its saved outcome. Cancelled and uncertain jobs cannot be redialed here."}
            </Notice>
            <div className="dialog-actions">
              <Button
                variant="secondary"
                disabled={busy || !selected.canRetry}
                onClick={() => void retry()}
              >
                {busy ? "Queuing…" : "Queue controlled retry"}
              </Button>
              {selected.mode === "simulation" && (
                <ButtonLink
                  href={`/simulator?announcementId=${selected.announcementId}`}
                >
                  Open simulated phone
                </ButtonLink>
              )}
              <Button disabled={busy} onClick={() => setSelected(null)}>
                Done
              </Button>
            </div>
          </>
        )}
      </Dialog>
    </>
  );
}
