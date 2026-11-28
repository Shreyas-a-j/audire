import type { Language } from "./types";
export type LanguageCheck = {
  name: string;
  status: "passed" | "warning" | "failed" | "not_applicable";
  message: string;
  expected: string[];
  actual: string[];
};
export type LanguageVersion = {
  language: Language;
  version: number;
  text: string | null;
  provider: string;
  status: string;
  backTranslation: string | null;
  backTranslationProvider: string | null;
  checks: LanguageCheck[];
  reviewedAt: string | null;
  approvedAt: string | null;
  audioUrl: string | null;
  audioProvider: string | null;
  audioDuration: number | null;
  audioSettings: Record<string, string | number> | null;
  error: string | null;
};
export type LanguagePreparation = {
  revision: number;
  sourceLanguage: Language;
  original: string;
  requiredLanguages: Language[];
  liveTranslationConfigured: boolean;
  liveSpeechConfigured: boolean;
  speechModel: string;
  versions: LanguageVersion[];
};
export function languagesReady(data: LanguagePreparation): boolean {
  return data.requiredLanguages.every((language) => {
    const row = data.versions.find((version) => version.language === language);
    return (
      !!row?.text?.trim() &&
      !!row.reviewedAt &&
      !row.checks.some((check) => check.status === "failed")
    );
  });
}
export function compatibleVoice<T extends { lang: string }>(
  voices: T[],
  language: Language,
): T | undefined {
  return voices.find(
    (voice) =>
      voice.lang.replaceAll("_", "-").toLowerCase().split("-")[0] === language,
  );
}
