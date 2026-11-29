"use client";
import { previewCopy } from "../lib/preview/config";
import { useEffect, useState } from "react";
import { apiRequest } from "../lib/api-client";
import {
  elapsed,
  modeLabels,
  percent,
  type ActivityMode,
  type Analytics,
  type Breakdown,
} from "../lib/analytics";
import {
  EmptyState,
  Field,
  Notice,
  Panel,
  Select,
  Skeleton,
} from "./ui/primitives";
import { useWorkspace } from "./workspace-provider";
export default function CommunicationAnalytics() {
  const { announcements } = useWorkspace();
  const [mode, setMode] = useState<ActivityMode>("simulation"),
    [id, setId] = useState("");
  const [data, setData] = useState<Analytics | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true,
      pending = false;
    const controller = new AbortController();
    setData(null);
    setError("");
    async function load() {
      if (pending) return;
      pending = true;
      try {
        const result = await apiRequest<Analytics>(
          `/communication-analytics?mode=${mode}${id ? `&announcementId=${id}` : ""}`,
          {
            signal: AbortSignal.any([
              controller.signal,
              AbortSignal.timeout(10000),
            ]),
          },
        );
        if (active) {
          setData(result);
          setError("");
        }
      } catch (reason) {
        if (active)
          setError(
            reason instanceof Error ? reason.message : "Analytics unavailable.",
          );
      } finally {
        pending = false;
      }
    }
    void load();
    const timer = setInterval(() => void load(), 2000);
    return () => {
      active = false;
      controller.abort();
      clearInterval(timer);
    };
  }, [mode, id]);
  const stats = data
    ? [
        [
          "Eligible recipients now",
          data.summary.eligibleRecipients,
          "Unique currently consented parents for notices in this scope.",
        ],
        [
          "Unique acknowledged",
          data.uniqueAcknowledged,
          `Distinct parents across ${data.uniqueRecipients} delivered-to parents.`,
        ],
        [
          "Acknowledgement rate",
          percent(data.acknowledgementRate),
          `${data.summary.acknowledged} acknowledged / ${data.summary.total} stored deliveries.`,
        ],
        [
          "Call answer rate",
          percent(data.answerRate),
          `${data.answeredAttempts} answered / ${data.startedAttempts} started attempts, including retries.`,
        ],
        [
          "Mean time to acknowledge",
          elapsed(data.meanAcknowledgementSeconds),
          `${data.timedAcknowledgements} timed acknowledgements; from first attempt start to explicit acknowledgement.`,
        ],
        [
          "Callback requests",
          data.summary.callbackRequests,
          "Delivery records with a saved callback request.",
        ],
        [
          "Unresolved recipients",
          data.unresolvedRecipients,
          "Distinct parents with at least one unacknowledged delivery.",
        ],
        [
          "Queued or active calls",
          data.summary.pending,
          previewCopy("Persistent jobs awaiting an outcome."),
        ],
      ]
    : [];
  return (
    <section aria-labelledby="communication-analytics-title" className="stack">
      <div className="section-intro">
        <div>
          <h2 id="communication-analytics-title">Communication insights</h2>
          <p className="muted">
            Saved outcomes, refreshed every 2 seconds. Answering never implies
            acknowledgement.
          </p>
        </div>
      </div>
      <div className="field-grid">
        <Field label="Activity source" htmlFor="analytics-mode">
          <Select
            id="analytics-mode"
            value={mode}
            onChange={(e) => setMode(e.target.value as ActivityMode)}
          >
            {Object.entries(modeLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Announcement scope" htmlFor="dashboard-delivery-filter">
          <Select
            id="dashboard-delivery-filter"
            value={id}
            onChange={(e) => setId(e.target.value)}
          >
            <option value="">All announcements in this source</option>
            {announcements.map((row) => (
              <option key={row.id} value={row.id}>
                {row.title} · {row.status}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <div className="source-strip">
        <strong>{modeLabels[mode]}</strong>
        <span>
          {mode === "live"
            ? "No simulated or fixture records included. Configuration is not proof of real delivery."
            : "Demonstration data only. These are not school pilot or live-provider results."}
        </span>
      </div>
      {error && (
        <Notice variant="warning" title="Insights could not refresh">
          {error}{" "}
          {data
            ? "Last successful snapshot remains visible."
            : "No metrics substituted."}
        </Notice>
      )}
      {!data && !error && (
        <div role="status" aria-label="Loading communication metrics">
          <Skeleton />
        </div>
      )}
      {data && (
        <>
          <dl className="insight-grid">
            {stats.map(([label, value, detail]) => (
              <div className="insight-stat" key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
                <p>{detail}</p>
              </div>
            ))}
          </dl>
          {!data.summary.total && (
            <EmptyState
              title="No delivery activity in this scope"
              description="Rates remain unavailable until a delivery or started call attempt exists. Try historical demo fixtures, or queue an approved sample."
            />
          )}
          <div className="dashboard-columns">
            <BreakdownPanel
              title="Classroom acknowledgements"
              description="Each delivery belongs to its announcement’s primary classroom; current enrollment is not used to rewrite history."
              rows={data.classrooms}
            />
            <BreakdownPanel
              title="Language delivery breakdown"
              description="Language saved on each delivery, with acknowledged / total deliveries."
              rows={data.languages}
            />
          </div>
          <details className="metric-definitions">
            <summary>How these metrics are counted</summary>
            <p>
              Rates use all stored deliveries in the selected source and
              announcement scope, including failed and cancelled deliveries.
              Acknowledgements are explicit parent responses. A parent may have
              several deliveries: unique acknowledged parents can also be
              unresolved if another notice remains unacknowledged. Eligibility
              is current, not the historical rate denominator. Callback requests
              and unresolved counts can overlap. No-data rates show a dash,
              never 0%.
            </p>
            <p>
              Mean acknowledgement time uses only nonnegative durations with
              both first-attempt and acknowledgement timestamps. The sample
              count is shown; it describes this dataset, not a service-level
              promise.
            </p>
          </details>
        </>
      )}
    </section>
  );
}
function BreakdownPanel({
  title,
  description,
  rows,
}: {
  title: string;
  description: string;
  rows: Breakdown[];
}) {
  return (
    <Panel title={title} description={description}>
      {rows.length ? (
        <ul className="breakdown-list">
          {rows.map((row) => (
            <li key={row.id}>
              <div>
                <strong>{row.name}</strong>
                <span>
                  {row.acknowledged} / {row.deliveries} · {row.rate}%
                </span>
              </div>
              <div className="language-track" aria-hidden="true">
                <span style={{ width: `${row.rate}%` }} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">No deliveries in this source and scope.</p>
      )}
    </Panel>
  );
}
