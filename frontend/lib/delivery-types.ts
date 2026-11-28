import type { Language } from "./types";
export type CallAttempt = {
  id: string;
  number: number;
  state: string;
  sequence: number;
  repeatCount: number;
  answeredAt: string | null;
  endedAt: string | null;
};
export type DeliveryRecord = {
  id: string;
  announcementId: string;
  revision: number;
  parentId: string;
  parentName: string;
  language: Language;
  mode: "fixture" | "simulation" | "live";
  call: string;
  response: string;
  status: string;
  callbackRequested: boolean;
  answeredBefore: boolean;
  attemptedAt: string | null;
  detail: string;
  announcementTitle: string;
  attempt: CallAttempt | null;
  jobState: string | null;
  nextAttemptAt: string | null;
  error: string | null;
  text: string | null;
  audioUrl: string | null;
  audioProvider: string | null;
  canRetry: boolean;
  attempts?: CallAttempt[];
  events?: {
    id: string;
    action: string;
    accepted: boolean;
    reason: string | null;
    createdAt: string;
  }[];
};
export type DeliverySummary = {
  eligibleRecipients: number;
  total: number;
  answered: number;
  acknowledged: number;
  answeredUnacknowledged: number;
  unanswered: number;
  failed: number;
  callbackRequests: number;
  pending: number;
  pendingFollowups: number;
};
export type CallAction =
  | "answer"
  | "decline"
  | "acknowledge"
  | "repeat"
  | "callback"
  | "end"
  | "no_answer"
  | "fail";
export type EventResult = {
  delivery: DeliveryRecord;
  deduplicated: boolean;
  ignored: boolean;
  reason: string | null;
};
export function canUseKeypad(record: DeliveryRecord | undefined): boolean {
  return (
    record?.mode === "simulation" &&
    record.attempt?.state === "answered" &&
    !record.attempt.endedAt
  );
}
export function phoneEvent(
  record: DeliveryRecord,
  action: CallAction,
  eventId: string,
) {
  if (!record.attempt)
    throw new Error("Wait for the worker to create a call attempt.");
  return {
    eventId,
    attemptId: record.attempt.id,
    expectedSequence: record.attempt.sequence,
    action,
  };
}
