"use client";
import { previewCopy } from "../lib/preview/config";
import { useState } from "react";
import { apiRequest } from "../lib/api-client";
import { useWorkspace } from "./workspace-provider";
import {
  Button,
  ButtonLink,
  Field,
  Notice,
  Panel,
  Select,
} from "./ui/primitives";
export default function DispatchControls({
  initialId = "",
  onQueued,
}: {
  initialId?: string;
  onQueued: () => void;
}) {
  const { announcements, activeAnnouncement, refreshData } = useWorkspace();
  const choices = announcements.filter(
    (row) =>
      !row.isArchived &&
      row.review?.approvedAt &&
      ["approved", "dispatching", "completed"].includes(row.status),
  );
  const [id, setId] = useState(initialId || activeAnnouncement?.id || ""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const selected = choices.find((row) => row.id === id) ?? choices[0];
  return (
    <Panel
      title="Queue an approved announcement"
      description={previewCopy("Simulation uses the persistent worker and real response events. It never contacts a telephone provider.")}
    >
      <Field
        label="Approved announcement for simulation"
        htmlFor="dispatch-announcement"
      >
        <Select
          id="dispatch-announcement"
          disabled={busy}
          value={selected?.id ?? ""}
          onChange={(event) => {
            setId(event.target.value);
            setMessage("");
          }}
        >
          {!choices.length && (
            <option value="">Approve a verified notice first</option>
          )}
          {choices.map((row) => (
            <option key={row.id} value={row.id}>
              {row.title} · revision {row.revision} · {row.status}
            </option>
          ))}
        </Select>
      </Field>
      {message && <p role="status">{message}</p>}
      <div className="panel-actions">
        <Button
          disabled={busy || !selected || selected.status !== "approved"}
          onClick={async () => {
            if (!selected || busy) return;
            setBusy(true);
            setMessage("");
            try {
              const result = await apiRequest<{ created: number }>(
                `/announcements/${selected.id}/dispatch`,
                {
                  method: "POST",
                  body: JSON.stringify({
                    revision: selected.revision,
                    mode: "simulation",
                  }),
                },
              );
              setMessage(
                `${result.created} new recipient deliveries queued. Existing records are never duplicated.`,
              );
              await refreshData();
              onQueued();
            } catch (error) {
              setMessage(
                error instanceof Error
                  ? error.message
                  : "Delivery could not be queued.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy
            ? "Checking and queuing…"
            : selected?.status === "approved"
              ? "Queue simulated calls"
              : "Simulation already dispatched / awaiting approval"}
        </Button>
        {selected && (
          <ButtonLink
            variant="secondary"
            href={`/simulator?announcementId=${selected.id}`}
          >
            Open parent phone simulator
          </ButtonLink>
        )}
        <ButtonLink variant="ghost" href="/studio">
          Create a notice
        </ButtonLink>
      </div>
      <Notice>
        Stored audio, current approval, reviewed languages, consent and active
        enrollment are checked before queuing and again before each attempt.
        Live calls are disabled for demonstration contacts. For a keyless
        complete workflow, use the judge’s fully dated sample.
      </Notice>
    </Panel>
  );
}
