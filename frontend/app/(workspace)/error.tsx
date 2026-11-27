"use client";
import { Button, ButtonLink } from "../../components/ui/primitives";
export default function WorkspaceError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section className="empty-state" role="alert">
      <p className="eyebrow">A moment to reconnect</p>
      <h1>This part of the workspace needs a fresh start.</h1>
      <p>
        Try again to reopen the screen. Saved drafts and school records have not
        been changed.
      </p>
      <div className="button-group">
        <Button onClick={reset}>Try again</Button>
        <ButtonLink href="/dashboard" variant="secondary">
          Back to overview
        </ButtonLink>
      </div>
    </section>
  );
}
