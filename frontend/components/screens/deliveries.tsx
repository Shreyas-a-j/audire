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
  PreviewLabel,
  Select,
  StatusBadge,
} from "../ui/primitives";
import {
  languages,
  previewDeliveries,
  previewParents,
  type PreviewDelivery,
} from "../../lib/demo-data";
import { formatTime } from "../../lib/format";
export default function Deliveries() {
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState("all"),
    [selected, setSelected] = useState<PreviewDelivery | null>(null);
  const display = (item: PreviewDelivery) =>
    item.response === "awaiting" ? item.call : item.response;
  const filtered = previewDeliveries.filter((item) => {
    const parent = previewParents.find(
      (parent) => parent.id === item.parentId,
    )!;
    return (
      parent.name.toLowerCase().includes(query.toLowerCase()) &&
      (filter === "all" || display(item) === filter)
    );
  });
  return (
    <>
      <PageHeading
        eyebrow="Delivery & understanding"
        title="A call connects. A response confirms."
        description="See the difference between reaching a parent and knowing they understood."
        action={
          <div className="pending-action">
            <Button disabled variant="secondary">
              <RefreshCw size={16} aria-hidden="true" />
              Retry calls · pending
            </Button>
            <span>Live telephony is not connected</span>
          </div>
        }
      />
      <Notice title="Delivery interface preview">
        Seven fixed examples demonstrate every status. They are separate from
        the backend’s historical totals. Nothing is dialling, queued or being
        retried in real time.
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
            Search delivery parent
          </label>
          <Input
            id="delivery-search"
            placeholder="Search parent…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <Field label="Display status" htmlFor="delivery-status">
          <Select
            id="delivery-status"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="dialling">Dialling</option>
            <option value="answered">Answered, awaiting response</option>
            <option value="acknowledged">Acknowledged</option>
            <option value="unanswered">Unanswered</option>
            <option value="failed">Failed</option>
            <option value="callback_requested">Callback requested</option>
          </Select>
        </Field>
      </div>
      <div className="table-header">
        <p>{filtered.length} of 7 status examples</p>
        <PreviewLabel>Static development data</PreviewLabel>
      </div>
      {filtered.length ? (
        <div className="table-surface">
          <table className="data-table">
            <caption className="sr-only">
              Fictional delivery examples with separate call and acknowledgement
              states
            </caption>
            <thead>
              <tr>
                <th scope="col">Parent</th>
                <th scope="col">Language</th>
                <th scope="col">Call status</th>
                <th scope="col">Parent response</th>
                <th scope="col">
                  <span className="sr-only">Details</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => {
                const parent = previewParents.find(
                  (parent) => parent.id === item.parentId,
                )!;
                return (
                  <tr key={item.id}>
                    <td data-label="Parent">
                      <strong>{parent.name}</strong>
                      <small className="cell-detail">Grade 1 · A</small>
                    </td>
                    <td data-label="Language">
                      {languages[parent.language].name}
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
                        aria-label={`View delivery for ${parent.name}`}
                      >
                        View details
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          title="No examples match"
          description="Clear the search or choose another delivery status."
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
      <div
        className="status-legend"
        aria-label="All delivery status indicators"
      >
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
        title="Delivery example"
        description="A static illustration, not a live call record."
      >
        {selected && (
          <>
            <dl className="detail-list">
              <div>
                <dt>Parent</dt>
                <dd>
                  {
                    previewParents.find(
                      (parent) => parent.id === selected.parentId,
                    )?.name
                  }
                </dd>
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
                <dt>Illustrative attempt time</dt>
                <dd>
                  {selected.attemptedAt
                    ? formatTime(selected.attemptedAt)
                    : "Not applicable to this example"}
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
