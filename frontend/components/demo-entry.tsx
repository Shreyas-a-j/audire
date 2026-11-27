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
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message ?? "Demo access is unavailable.");
      router.push("/dashboard");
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
          ? "Opening teacher demo…"
          : secondary
            ? "Explore the demo"
            : "Enter teacher demo"}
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
