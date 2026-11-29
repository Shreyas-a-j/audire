"use client";
import { apiRequest } from "../lib/api-client";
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
      await apiRequest("/demo/session", { method: "POST", body: "{}" });
      if (secondary) router.push("/dashboard");
      else {
        const workflow = await apiRequest<{id:string}>("/demo/workflow", {method:"POST",body:"{}"});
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
