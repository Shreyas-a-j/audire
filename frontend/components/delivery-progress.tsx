import type { DeliverySummary } from "../lib/delivery-types";
import { Notice, Panel } from "./ui/primitives";
export default function DeliveryProgress({
  summary,
  error,
}: {
  summary: DeliverySummary | null;
  error?: string;
}) {
  const fields: [keyof DeliverySummary, string][] = [
    ["eligibleRecipients", "Eligible recipients"],
    ["acknowledged", "Acknowledged"],
    ["answeredUnacknowledged", "Answered · awaiting acknowledgement"],
    ["unanswered", "Unanswered / declined"],
    ["failed", "Failed deliveries"],
    ["callbackRequests", "Callback requests"],
    ["pendingFollowups", "Pending follow-ups"],
    ["pending", "Queued or active calls"],
  ];
  return (
    <Panel
      title="Delivery progress"
      description="Refreshes every 2 seconds. Answered calls and explicit parent responses remain separate."
    >
      {error && (
        <Notice variant="warning">
          {error}{" "}
          {summary
            ? "Displaying the last confirmed snapshot."
            : "No saved snapshot is available."}
        </Notice>
      )}
      <dl className="delivery-counts">
        {fields.map(([key, label]) => (
          <div key={key}>
            <dt>{label}</dt>
            <dd>{summary?.[key] ?? "—"}</dd>
          </div>
        ))}
      </dl>
      <p className="field-hint">
        Across all notices, outcome counts are recipient-delivery records;
        eligibility counts unique currently eligible parents. Choose a notice
        for a recipient-level view.
      </p>
    </Panel>
  );
}
