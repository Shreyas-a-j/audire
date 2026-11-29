"use client";
import { previewCopy } from "../lib/preview/config";
import { useEffect, useState } from "react";
import { apiRequest } from "../lib/api-client";
import { Button, Notice } from "./ui/primitives";
type Provider = {
  id: string;
  label: string;
  mode: "configured" | "demo" | "unavailable";
  detail: string;
};
export default function ProviderStatus() {
  const [rows, setRows] = useState<Provider[]>([]),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false);
  async function load() {
    setLoading(true);
    setError("");
    try {
      setRows(await apiRequest<Provider[]>("/integration-status"));
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Provider status unavailable.",
      );
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  return (
    <>
      <div className="panel-actions">
        <Button
          variant="secondary"
          disabled={loading}
          onClick={() => void load()}
        >
          {loading ? "Checking configuration…" : "Refresh provider status"}
        </Button>
      </div>
      {error && <Notice variant="warning">{error}</Notice>}
      <div className="integration-list">
        {rows.map((row) => (
          <div key={row.id}>
            <span>
              <strong>{row.label}</strong>
              <small>{row.detail}</small>
            </span>
            <span
              className={`status status-${row.mode === "unavailable" ? "amber" : "neutral"}`}
            >
              {row.mode === "demo"
                ? "Demonstration mode"
                : row.mode === "configured"
                  ? "Configured · unverified"
                  : "Unavailable"}
            </span>
          </div>
        ))}
      </div>
      <p className="field-hint">{previewCopy(" Server configuration only. No provider connectivity test or secret value is returned. ")}</p>
    </>
  );
}
