import type { DeliverySummary } from "./delivery-types";
export type ActivityMode = "simulation" | "fixture" | "live";
export const modeLabels: Record<ActivityMode, string> = {
  simulation: "Simulated calls",
  fixture: "Historical demo fixtures",
  live: "Live provider calls",
};
export type Breakdown = {
  id: string;
  name: string;
  deliveries: number;
  acknowledged: number;
  rate: number;
};
export type Analytics = {
  mode: ActivityMode;
  summary: DeliverySummary;
  uniqueRecipients: number;
  uniqueAcknowledged: number;
  unresolvedRecipients: number;
  acknowledgementRate: number | null;
  answeredAttempts: number;
  startedAttempts: number;
  answerRate: number | null;
  meanAcknowledgementSeconds: number | null;
  timedAcknowledgements: number;
  classrooms: Breakdown[];
  languages: Breakdown[];
};
export function percent(value: number | null): string {
  return value === null ? "—" : `${value}%`;
}
export function elapsed(seconds: number | null): string {
  if (seconds === null) return "—";
  return seconds < 60
    ? `${Math.round(seconds)} sec`
    : `${(seconds / 60).toFixed(1)} min`;
}
export function csvCell(value: string): string {
  const safe = /^[\s]*[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}
