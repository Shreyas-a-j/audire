"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Button } from "./ui/primitives";
export function DemoEntry({ secondary = false }: { secondary?: boolean }) {
  const [pending, setPending] = useState(false),
    [error, setError] = useState("");
  const router = useRouter();
  async function enter() {
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/backend/demo/session", {
        method: "POST",
        signal: AbortSignal.timeout(10000),
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message ?? "Demo access is unavailable.");
      if (secondary) router.push("/dashboard");
      else {
        const sample = await fetch("/api/backend/demo/workflow", {
          method: "POST",
          signal: AbortSignal.timeout(10000),
          headers: { "Content-Type": "application/json" },
          body: "{}",
        });
        const workflow = await sample.json();
        if (!sample.ok)
          throw new Error(
            workflow.error?.message ?? "The sample could not be loaded.",
          );
        router.push(`/demo?id=${workflow.id}`);
      }
      router.refresh();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not start demo session.",
      );
      setPending(false);
    }
  }
  return (
    <div className="demo-entry-control">
      <Button
        variant={secondary ? "secondary" : "primary"}
        onClick={enter}
        disabled={pending}
      >
        {pending
          ? "Loading demonstration…"
          : secondary
            ? "Teacher dashboard"
            : "Start Demo"}
        <ArrowRight size={16} aria-hidden="true" />
      </Button>
      {error && (
        <p className="field-hint warning-text" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
