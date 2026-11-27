export type Language = "en" | "hi" | "kn";
export type Priority = "standard" | "important" | "urgent";
export type Summary = {
  demo_mode: boolean;
  school: { name: string; timezone: string };
  teacher_name: string;
  classrooms: number;
  parent_contacts: number;
  announcements_count: number;
  deliveries: number;
  answered_calls: number;
  acknowledged_deliveries: number;
  language_preferences: Record<string, number>;
  announcements: { title: string; classroom: string; status: string }[];
};
export type Snapshot = {
  summary: Summary | null;
  backend: boolean;
  database: boolean;
  checkedAt: string;
};
export type Draft = {
  title: string;
  text: string;
  classroomIds: string[];
  audience: "all" | "selected";
  recipientIds: string[];
  priority: Priority;
  language: Language;
  revision: number;
  savedAt: string | null;
};
export type Review = {
  extractedTitle?: string;
  eventType?: string;
  targetClassroom?: string;
  deadline?: string;
  amounts?: string;
  parentAction?: string;
  priority?: Priority | null;
  revision: number;
  mode: "sample" | "manual";
  event: string;
  date: string;
  time: string;
  location: string;
  numbers: string;
  checks: {
    details: boolean;
    numbers: boolean;
    audience: boolean;
    language: boolean;
  };
  approvedAt: string | null;
};
export type LocalAnnouncement = {
  id: string;
  title: string;
  text: string;
  classroomIds: string[];
  recipientCount: number;
  language: Language;
  revision: number;
  approvedAt: string;
};
export type Preferences = {
  language: Language;
  compact: boolean;
  reduceMotion: boolean;
};
export type Workspace = {
  version: 2;
  draft: Draft;
  review: Review | null;
  history: LocalAnnouncement[];
  preferences: Preferences;
};
export type CallStatus =
  | "pending"
  | "dialling"
  | "answered"
  | "unanswered"
  | "failed";
export type ResponseStatus = "awaiting" | "acknowledged" | "callback_requested";
