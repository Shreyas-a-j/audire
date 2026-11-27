"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button, ButtonLink } from "../components/ui/primitives";
export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <main className="standalone-state">
      <p className="eyebrow">A moment to reconnect</p>
      <h1>This page couldn’t be opened.</h1>
      <p>Your saved browser drafts and school data have not been changed.</p>
      <div className="button-group">
        <Button
          disabled={pending}
          onClick={() =>
            startTransition(() => {
              router.refresh();
              reset();
            })
          }
        >
          {pending ? "Trying again…" : "Try again"}
        </Button>
        <ButtonLink href="/" variant="secondary">
          Welcome screen
        </ButtonLink>
      </div>
    </main>
  );
}
