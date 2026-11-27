import type { Draft, Language, Review } from "./types";

export type ApiClassroom = {
  id: string;
  name: string;
  academicYear: string;
  room: string;
  isArchived: boolean;
};
export type ApiParent = {
  id: string;
  name: string;
  studentName: string;
  language: Language;
  consent: "unknown" | "granted" | "revoked";
  consentSource: string | null;
  classroomIds: string[];
  phone: null;
  contactReference: string;
};
export type AnnouncementStatus =
  | "draft"
  | "processing"
  | "review_required"
  | "approved"
  | "dispatching"
  | "completed"
  | "failed"
  | "cancelled";
export type ApiAnnouncement = Draft & {
  processingData?: {
    provider: "local" | "gemini";
    reference: string;
    timezone: string;
    fallbackReason: string | null;
    extracted: { missing: string[]; ambiguous: string[] };
    checks: {
      name: string;
      status: "passed" | "warning" | "failed" | "not_applicable";
      message: string;
      source: "deterministic";
    }[];
  } | null;
  id: string;
  status: AnnouncementStatus;
  isArchived: boolean;
  recipientCount: number;
  review: Review | null;
};
export type ApiDelivery = {
  id: string;
  parentId: string;
  parentName: string;
  language: Language;
  call: string;
  response: string;
  attemptedAt: string | null;
  detail: string;
  announcementTitle: string;
};
