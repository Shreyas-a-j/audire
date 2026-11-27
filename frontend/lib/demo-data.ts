import type { CallStatus, Language, ResponseStatus } from "./types";

// Temporary UI fixtures only. Never merge these records into API response data.
export const languages: Record<Language, { name: string; native: string }> = {
  en: { name: "English", native: "English" },
  hi: { name: "Hindi", native: "हिन्दी" },
  kn: { name: "Kannada", native: "ಕನ್ನಡ" },
};
export const previewClassrooms = [
  { id: "grade-1", name: "Grade 1 · A", room: "Room 101", colour: "sage" },
  { id: "grade-2", name: "Grade 2 · A", room: "Room 102", colour: "sand" },
  { id: "grade-3", name: "Grade 3 · A", room: "Room 103", colour: "lavender" },
];
export const previewParents = Array.from({ length: 30 }, (_, index) => ({
  id: `demo:parent-${String(index + 1).padStart(3, "0")}`,
  name: `Fictional Parent ${String(index + 1).padStart(2, "0")}`,
  student: `Fictional Student ${String(index + 1).padStart(2, "0")}`,
  classroomId: previewClassrooms[Math.floor(index / 10)].id,
  language: (["en", "hi", "kn"] as const)[index % 3],
  consent:
    index === 8 || index === 27 ? ("unknown" as const) : ("granted" as const),
  phone: null,
}));
export const SAMPLE_TITLE = "Parent–teacher meeting";
export const SAMPLE_TEXT =
  "Dear parents, our parent–teacher meeting will be held on Monday, 30 November 2026, at 10:00 AM in Room 101. Please bring your child’s notebook. The meeting will last 30 minutes. Thank you.";
export const sampleTranslations: Record<
  Language,
  { text: string; backTranslation: string }
> = {
  en: { text: SAMPLE_TEXT, backTranslation: SAMPLE_TEXT },
  hi: {
    text: "प्रिय अभिभावकों, हमारी अभिभावक–शिक्षक बैठक सोमवार, 30 नवंबर 2026 को सुबह 10:00 बजे कमरा 101 में होगी। कृपया अपने बच्चे की नोटबुक लाएँ। बैठक 30 मिनट तक चलेगी। धन्यवाद।",
    backTranslation:
      "Dear parents, our parent–teacher meeting will take place on Monday, 30 November 2026 at 10:00 AM in Room 101. Please bring your child’s notebook. The meeting will last 30 minutes. Thank you.",
  },
  kn: {
    text: "ಪ್ರಿಯ ಪೋಷಕರೇ, ನಮ್ಮ ಪೋಷಕ–ಶಿಕ್ಷಕರ ಸಭೆಯು ಸೋಮವಾರ, 30 ನವೆಂಬರ್ 2026 ರಂದು ಬೆಳಿಗ್ಗೆ 10:00 ಗಂಟೆಗೆ ಕೊಠಡಿ 101 ರಲ್ಲಿ ನಡೆಯಲಿದೆ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ಮಗುವಿನ ನೋಟ್ ಪುಸ್ತಕವನ್ನು ತನ್ನಿ. ಸಭೆಯು 30 ನಿಮಿಷಗಳ ಕಾಲ ನಡೆಯಲಿದೆ. ಧನ್ಯವಾದಗಳು.",
    backTranslation:
      "Dear parents, our parent–teacher meeting will be held on Monday, 30 November 2026 at 10:00 AM in Room 101. Please bring your child’s notebook. The meeting will last 30 minutes. Thank you.",
  },
};
export type PreviewDelivery = {
  id: string;
  parentId: string;
  call: CallStatus;
  response: ResponseStatus;
  attemptedAt: string | null;
  detail: string;
};
export const previewDeliveries: PreviewDelivery[] = [
  {
    id: "preview-1",
    parentId: previewParents[0].id,
    call: "answered",
    response: "acknowledged",
    attemptedAt: "2026-11-27T09:32:00+05:30",
    detail:
      "Fictional parent pressed 1 to acknowledge. This is a static interface example.",
  },
  {
    id: "preview-2",
    parentId: previewParents[1].id,
    call: "answered",
    response: "awaiting",
    attemptedAt: "2026-11-27T09:32:00+05:30",
    detail:
      "The example call was answered, but no acknowledgement was received.",
  },
  {
    id: "preview-3",
    parentId: previewParents[2].id,
    call: "dialling",
    response: "awaiting",
    attemptedAt: null,
    detail: "Illustrates a call in progress. No call is actually running.",
  },
  {
    id: "preview-4",
    parentId: previewParents[3].id,
    call: "pending",
    response: "awaiting",
    attemptedAt: null,
    detail:
      "Illustrates a call waiting to be attempted. There is no active queue.",
  },
  {
    id: "preview-5",
    parentId: previewParents[4].id,
    call: "unanswered",
    response: "awaiting",
    attemptedAt: "2026-11-27T09:31:00+05:30",
    detail:
      "Illustrates a call that rang without an answer. Retry scheduling is pending integration.",
  },
  {
    id: "preview-6",
    parentId: previewParents[5].id,
    call: "failed",
    response: "awaiting",
    attemptedAt: "2026-11-27T09:31:00+05:30",
    detail:
      "Illustrates a provider failure. There is no live provider or real error.",
  },
  {
    id: "preview-7",
    parentId: previewParents[6].id,
    call: "answered",
    response: "callback_requested",
    attemptedAt: "2026-11-27T09:30:00+05:30",
    detail:
      "Illustrates an explicit request to speak with the teacher. A callback has not been scheduled.",
  },
];
