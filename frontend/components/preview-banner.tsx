"use client";
import { useState } from "react";
import { PREVIEW_STORAGE_KEY } from "../lib/preview/config";
import { Button, Dialog } from "./ui/primitives";
export function PreviewBanner() {
  const [confirm, setConfirm] = useState(false),
    [error, setError] = useState("");
  return (
    <aside
      className="browser-preview-banner"
      aria-label="Frontend-only preview"
    >
      <div>
        <strong>Browser-only preview</strong>
        <p>
          Fictional records saved on this browser only. No backend, live AI or
          real calls. Data is not shared across devices. Use fictional
          information.
        </p>
      </div>
      <Button variant="secondary" onClick={() => setConfirm(true)}>
        Reset preview data
      </Button>
      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Reset this browser’s preview?"
        description="This removes only the browser preview’s fictional records, approvals and simulated responses. The Docker application is separate."
      >
        {error && <p role="alert">{error}</p>}
        <div className="dialog-actions">
          <Button variant="secondary" onClick={() => setConfirm(false)}>
            Keep preview data
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              try {
                for (const key of [
                  PREVIEW_STORAGE_KEY,
                  "audire:preview:active-announcement",
                  "audire:preview:preferences",
                ])
                  localStorage.removeItem(key);
                location.assign("/");
              } catch {
                setError(
                  "Browser storage could not be reset. Check site storage permissions.",
                );
              }
            }}
          >
            Reset preview
          </Button>
        </div>
      </Dialog>
    </aside>
  );
}
