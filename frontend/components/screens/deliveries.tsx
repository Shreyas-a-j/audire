"use client";
import { useState } from "react";
import { CheckCheck, Phone, RefreshCw, Search } from "lucide-react";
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
import { apiRequest } from "../../lib/api-client";
import type { ApiDelivery } from "../../lib/api-types";
import { useDeliveryFeed } from "../use-delivery-feed";
import DispatchControls from "../dispatch-controls";
import DeliveryProgress from "../delivery-progress";
import { languages } from "../../lib/demo-data";
import { formatTime } from "../../lib/format";
export default function Deliveries({ initialId = "" }: { initialId?: string }) {
  const { records, summary, loading, error, refresh } = useDeliveryFeed();
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState("all"),
    [selected, setSelected] = useState<ApiDelivery | null>(null),
    [actionError, setActionError] = useState("");
  const current = records.find((row) => row.id === selected?.id);
  const currentSelection = selected ? { ...selected, ...current } : null;
  async function retry() {
    if (!currentSelection?.attempt) return;
    try {
      await apiRequest(`/deliveries/${currentSelection.id}/retry`, {
        method: "POST",
        body: JSON.stringify({ attemptId: currentSelection.attempt.id }),
      });
      setSelected(null);
      refresh();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Retry could not be queued.",
      );
    }
  }
  const display = (item: ApiDelivery) =>
    ["awaiting", "pending"].includes(item.response) ? item.call : item.response;
  const filtered = records.filter(
    (item) =>
      `${item.parentName} ${item.announcementTitle}`
        .toLowerCase()
        .includes(query.toLowerCase()) &&
      (filter === "all" || display(item) === filter),
  );
  return (
    <>
      <PageHeading
        eyebrow="Delivery & understanding"
        title="A call connects. A response confirms."
        description="Persistent delivery jobs and parent responses update automatically every 2 seconds."
        action={
          <div className="button-group">
            <Button variant="secondary" disabled={loading} onClick={refresh}>
              <RefreshCw size={16} aria-hidden="true" />
              Refresh records
            </Button>
          </div>
        }
      />
      <DispatchControls initialId={initialId} onQueued={refresh} />
      <DeliveryProgress summary={summary} error={error} />
      {actionError && <Notice variant="warning">{actionError}</Notice>}
      <div className="delivery-explainer">
        <div>
          <Phone size={20} aria-hidden="true" />
          <h2>Call status</h2>
          <p>Did the call reach someone?</p>
        </div>
        <span className="explainer-divider" aria-hidden="true">
          ≠
        </span>
        <div>
          <CheckCheck size={20} aria-hidden="true" />
          <h2>Parent response</h2>
          <p>Did the parent explicitly acknowledge?</p>
        </div>
        <p>Answered and acknowledged are always tracked separately.</p>
      </div>
      <div className="toolbar">
        <div className="search-field">
          <Search size={17} aria-hidden="true" />
          <label className="sr-only" htmlFor="delivery-search">
            Search delivery parent or announcement
          </label>
          <Input
            id="delivery-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search parent or announcement…"
          />
        </div>
        <Field label="Display status" htmlFor="delivery-status">
          <Select
            id="delivery-status"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            {[
              "pending", "dialling", "ringing", "answered", "no_answer", "declined", "failed", "cancelled", "acknowledged", "callback_requested",
            ].map((status) => (
              <option key={status} value={status}>
                {status.replaceAll("_", " ")}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      {error && (
        <Notice variant="warning" title="Delivery history unavailable">
          {error}
        </Notice>
      )}
      {loading ? (
        <PageSkeleton />
      ) : (
        !error && (
          <>
            <div className="table-header">
              <p>
                {filtered.length} of {records.length} delivery records
              </p>
              <PreviewLabel>School database</PreviewLabel>
            </div>
            {filtered.length ? (
              <div className="table-surface">
                <table className="data-table">
                  <caption className="sr-only">
                    Stored delivery records with separate call and
                    acknowledgement states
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
                    {filtered.map((item) => (
                      <tr key={item.id}>
                        <td data-label="Parent & announcement">
                          <strong>{item.parentName}</strong>
                          <small className="cell-detail">
                            {item.announcementTitle}
                          </small>
                        </td>
                        <td data-label="Language">
                          {languages[item.language].name}
                        </td>
                        <td data-label="Call status">
                          <StatusBadge status={item.call} />
                        </td>
                        <td data-label="Parent response">
                          <StatusBadge status={item.response} />
                        </td>
                        <td data-label="Details">
                          <Button
                            variant="ghost"
                            onClick={async () => {
                              try {
                                setSelected(
                                  await apiRequest<ApiDelivery>(
                                    `/deliveries/${item.id}`,
                                  ),
                                );
                              } catch (error) {
                                setActionError(
                                  error instanceof Error
                                    ? error.message
                                    : "Delivery detail unavailable.",
                                );
                              }
                            }}
                            aria-label={`View delivery for ${item.parentName}`}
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
                title="No delivery records match"
                description="Try another filter. Queue an approved announcement above to create a simulated batch."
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
          </>
        )
      )}
      <div className="status-legend" aria-label="Delivery status indicators">
        {(
          [
            "pending",
            "dialling",
            "ringing",
            "answered",
            "no_answer",
            "declined",
            "cancelled",
            "acknowledged",
            "unanswered",
            "failed",
            "callback_requested",
          ] as const
        ).map((status) => (
          <StatusBadge key={status} status={status} />
        ))}
      </div>
      <Dialog
        open={!!selected}
        onClose={() => setSelected(null)}
        title="Delivery and call attempts"
        description="Recorded transport and explicit parent-response evidence. Simulation never uses a telephone network."
      >
        {currentSelection && (
          <>
            <dl className="detail-list">
              <div>
                <dt>Parent</dt>
                <dd>{currentSelection.parentName}</dd>
              </div>
              <div>
                <dt>Announcement</dt>
                <dd>{currentSelection.announcementTitle}</dd>
              </div>
              <div>
                <dt>Call status</dt>
                <dd>
                  <StatusBadge status={currentSelection.call} />
                </dd>
              </div>
              <div>
                <dt>Parent response</dt>
                <dd>
                  <StatusBadge status={currentSelection.response} />
                </dd>
              </div>
              <div>
                <dt>Last attempt</dt>
                <dd>
                  {currentSelection.attemptedAt
                    ? formatTime(currentSelection.attemptedAt)
                    : "No attempt recorded"}
                </dd>
              </div>
            </dl>
            <Notice>{currentSelection.detail}</Notice>
            {selected?.attempts?.map((attempt) => (
              <p key={attempt.id}>
                Attempt {attempt.number}: {attempt.state} ·{" "}
                {attempt.answeredAt ? "answered" : "not answered"} · repeat
                requests: {attempt.repeatCount}
              </p>
            ))}
            {selected?.events?.length ? (
              <details>
                <summary>Persisted call events</summary>
                {selected.events.map((event) => (
                  <p key={event.id}>
                    {event.action} ·{" "}
                    {event.accepted ? "applied" : `ignored: ${event.reason}`}
                  </p>
                ))}
              </details>
            ) : null}
            <div className="dialog-actions">
              <Button
                variant="secondary"
                disabled={!currentSelection.canRetry}
                onClick={() => void retry()}
              >
                Queue controlled retry
              </Button>
              <Button onClick={() => setSelected(null)}>Done</Button>
            </div>
          </>
        )}
      </Dialog>
    </>
  );
}
