"use client";
import { useEffect, useState } from "react";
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
import { languages } from "../../lib/demo-data";
import { formatTime } from "../../lib/format";
export default function Deliveries() {
  const [records, setRecords] = useState<ApiDelivery[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState<string | null>(null),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState("all"),
    [selected, setSelected] = useState<ApiDelivery | null>(null);
  async function load() {
    setLoading(true);
    try {
      setRecords(await apiRequest<ApiDelivery[]>("/deliveries"));
      setError(null);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Delivery records could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);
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
        description="Historical database records keep call transport and parent acknowledgement separate."
        action={
          <div className="button-group">
            <Button
              variant="secondary"
              disabled={loading}
              onClick={() => void load()}
            >
              <RefreshCw size={16} aria-hidden="true" />
              Refresh records
            </Button>
            <Button disabled variant="secondary">
              Retry calls · pending
            </Button>
          </div>
        }
      />
      <Notice title="Stored demonstration records · calling disabled">
        These records come from the school database, including fictional seeded
        call history. No new call, callback or outbound job can be dispatched in
        this phase.
      </Notice>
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
              "pending",
              "dialling",
              "answered",
              "acknowledged",
              "unanswered",
              "failed",
              "callback_requested",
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
                            onClick={() => setSelected(item)}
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
                description="Try another filter. New announcements are not dispatched in this phase."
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
            "answered",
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
        title="Stored delivery record"
        description="Historical demonstration data from the school database."
      >
        {selected && (
          <>
            <dl className="detail-list">
              <div>
                <dt>Parent</dt>
                <dd>{selected.parentName}</dd>
              </div>
              <div>
                <dt>Announcement</dt>
                <dd>{selected.announcementTitle}</dd>
              </div>
              <div>
                <dt>Call status</dt>
                <dd>
                  <StatusBadge status={selected.call} />
                </dd>
              </div>
              <div>
                <dt>Parent response</dt>
                <dd>
                  <StatusBadge status={selected.response} />
                </dd>
              </div>
              <div>
                <dt>Last attempt</dt>
                <dd>
                  {selected.attemptedAt
                    ? formatTime(selected.attemptedAt)
                    : "No attempt recorded"}
                </dd>
              </div>
            </dl>
            <Notice>{selected.detail}</Notice>
            <div className="dialog-actions">
              <Button variant="secondary" disabled>
                Call / callback · pending
              </Button>
              <Button onClick={() => setSelected(null)}>Done</Button>
            </div>
          </>
        )}
      </Dialog>
    </>
  );
}
