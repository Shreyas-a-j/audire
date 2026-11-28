"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCheck, RefreshCw, Save, Volume2, Square } from "lucide-react";
import { apiRequest } from "../lib/api-client";
import { languages } from "../lib/demo-data";
import {
  compatibleVoice,
  languagesReady,
  type LanguagePreparation,
  type LanguageVersion,
} from "../lib/language-types";
import type { Language } from "../lib/types";
import { Button, Field, Notice, Panel, Select } from "./ui/primitives";

const providerNames: Record<string, string> = {
  source: "Original language · stored copy",
  authored_sample: "Pre-translated sample · predefined, not live translation",
  manual_required: "Manual translation required · no text has been generated",
  manual: "Manual translation · entered by a teacher",
  sarvam: "Sarvam AI · live translation response",
  demo: "Legacy authored demonstration record",
  "demo-fixture":
    "Pre-translated historical sample · predefined, not live translation",
};

function BrowserSpeech({
  text,
  language,
  disabled,
}: {
  text: string;
  language: Language;
  disabled: boolean;
}) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [supported, setSupported] = useState(false),
    [speaking, setSpeaking] = useState(false),
    [error, setError] = useState("");
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const synthesis = window.speechSynthesis;
    setSupported(true);
    const refresh = () => setVoices(synthesis.getVoices());
    refresh();
    synthesis.addEventListener("voiceschanged", refresh);
    return () => {
      synthesis.removeEventListener("voiceschanged", refresh);
      synthesis.cancel();
    };
  }, []);
  useEffect(() => {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
    setError("");
  }, [language, text, disabled]);
  const voice = compatibleVoice(voices, language);
  return (
    <div className="stack">
      <p className="field-hint">
        {voice
          ? `Browser speech preview · ${voice.name} (${voice.lang}). ${voice.localService ? "Device voice" : "Browser/OS voice service"}; not Sarvam output. Duration is unavailable.`
          : supported
            ? `No compatible ${languages[language].name} browser voice is installed or exposed. Use bundled sample audio or configure Sarvam speech.`
            : "Browser speech synthesis is unavailable. Use stored sample audio or configure Sarvam speech."}
      </p>
      {error && <Notice variant="warning">{error}</Notice>}
      <div className="panel-actions">
        <Button
          variant="secondary"
          disabled={disabled || !voice || !text || speaking}
          onClick={() => {
            if (!voice) return;
            const message = new SpeechSynthesisUtterance(text);
            message.voice = voice;
            message.lang = voice.lang;
            message.onend = () => setSpeaking(false);
            message.onerror = () => {
              setSpeaking(false);
              setError(
                "The browser could not play this voice. Try stored audio or a configured speech provider.",
              );
            };
            utterance.current = message;
            window.speechSynthesis.cancel();
            window.speechSynthesis.speak(message);
            setSpeaking(true);
          }}
        >
          <Volume2 size={15} aria-hidden="true" />
          Listen with browser voice
        </Button>
        <Button
          variant="ghost"
          disabled={!speaking}
          onClick={() => {
            window.speechSynthesis.cancel();
            setSpeaking(false);
          }}
        >
          <Square size={14} aria-hidden="true" />
          Stop browser speech
        </Button>
      </div>
    </div>
  );
}

export default function LanguagePreparationPanel({
  id,
  revision,
  locked,
  onReadinessChange,
}: {
  id: string;
  revision: number;
  locked: boolean;
  onReadinessChange: (ready: boolean) => void;
}) {
  const [data, setData] = useState<LanguagePreparation | null>(null);
  const [language, setLanguage] = useState<Language>("hi"),
    [text, setText] = useState("");
  const [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const inFlight = useRef(false);
  const path = `/announcements/${id}/translations`;
  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError("");
      try {
        setData(await apiRequest<LanguagePreparation>(path, { signal }));
      } catch (failure) {
        if (!signal?.aborted)
          setError(
            failure instanceof Error
              ? failure.message
              : "Language versions could not be loaded.",
          );
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [path],
  );
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load, revision, locked]);
  const selected = data?.versions.find((row) => row.language === language);
  useEffect(() => {
    setText(selected?.text ?? "");
  }, [selected]);
  const dirty = text !== (selected?.text ?? "");
  useEffect(() => {
    onReadinessChange(
      !!data && !loading && !busy && !dirty && languagesReady(data),
    );
  }, [data, loading, busy, dirty, onReadinessChange]);
  async function action(
    suffix: string,
    body: object,
    success: string,
    method = "POST",
  ) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await apiRequest<LanguagePreparation>(path + suffix, {
        method,
        body: JSON.stringify(body),
      });
      setData(result);
      setMessage(success);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Preparation failed. Your saved versions are preserved.",
      );
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  const mutation = { revision, version: selected?.version ?? 1 };
  const source = language === data?.sourceLanguage;
  const failed =
    selected?.checks.filter((check) => check.status === "failed") ?? [];
  return (
    <Panel
      title="Languages & listening"
      description="Prepare one reviewed version per required language. Audio is labelled by its actual source."
    >
      {loading && <p role="status">Loading stored language versions…</p>}
      {error && (
        <Notice variant="warning" title="Preparation needs attention">
          {error}
          <div className="panel-actions">
            <Button
              variant="ghost"
              disabled={busy || dirty}
              onClick={() => void load()}
            >
              Reload saved versions
            </Button>
          </div>
        </Notice>
      )}
      {message && <p role="status">{message}</p>}
      {data && (
        <>
          <p className="field-hint">
            Required for current eligible recipients:{" "}
            {data.requiredLanguages
              .map((code) => languages[code].name)
              .join(", ")}
            . Sarvam translation/speech:{" "}
            {data.liveTranslationConfigured
              ? "credentials configured (validity checked on request)"
              : "not configured · keyless samples/manual mode"}
            .
          </p>
          <Field label="Review language" htmlFor="review-language">
            <Select
              id="review-language"
              value={language}
              disabled={busy || dirty}
              onChange={(event) => {
                setLanguage(event.target.value as Language);
                setMessage("");
              }}
            >
              {(["en", "hi", "kn"] as Language[]).map((code) => (
                <option key={code} value={code}>
                  {languages[code].native} ·{" "}
                  {data.requiredLanguages.includes(code)
                    ? "required"
                    : "optional"}
                </option>
              ))}
            </Select>
          </Field>
          {dirty && (
            <p role="status" className="field-hint">
              Save or confirm this translation before switching languages or
              preparing audio.
            </p>
          )}
          {!selected ? (
            <Notice title="Language versions have not been prepared">
              <Button
                disabled={busy || locked}
                onClick={() =>
                  void action(
                    "/prepare",
                    { revision },
                    "Stored source and exact sample matches prepared. Other languages need manual text.",
                  )
                }
              >
                Prepare language versions
              </Button>
            </Notice>
          ) : (
            <>
              <p className="eyebrow">
                {providerNames[selected.provider] ?? selected.provider}
              </p>
              {selected.error && (
                <Notice variant="warning">{selected.error}</Notice>
              )}
              <Field
                label={`${languages[language].name} announcement`}
                htmlFor="translation-text"
                hint={
                  source
                    ? "The original copy is locked. Change its source in the studio to create a new revision."
                    : "Edit or enter a translation. Changes clear prior language review, back-translation and audio."
                }
              >
                <textarea
                  id="translation-text"
                  lang={language}
                  className="input translation-editor"
                  rows={7}
                  maxLength={5000}
                  value={text}
                  readOnly={source || locked}
                  disabled={busy}
                  onChange={(event) => setText(event.target.value)}
                  aria-describedby="translation-text-hint"
                />
              </Field>
              <div className="panel-actions">
                <Button
                  variant="secondary"
                  disabled={busy || locked || source || !dirty}
                  onClick={() =>
                    void action(
                      `/${language}`,
                      { ...mutation, text, reviewed: false },
                      "Translation saved; critical checks recalculated.",
                      "PUT",
                    )
                  }
                >
                  <Save size={15} aria-hidden="true" />
                  Save translation
                </Button>
                <Button
                  variant="ghost"
                  disabled={
                    busy ||
                    locked ||
                    source ||
                    dirty ||
                    !data.liveTranslationConfigured
                  }
                  onClick={() =>
                    void action(
                      `/${language}/generate`,
                      mutation,
                      "Live translation response saved. Inspect its source and back-translation checks.",
                    )
                  }
                >
                  <RefreshCw size={15} aria-hidden="true" />
                  {selected.provider === "sarvam"
                    ? "Regenerate with Sarvam"
                    : "Translate with Sarvam"}
                </Button>
              </div>
              <p className="field-hint">
                Live regeneration replaces this language text and clears
                review/audio. Without a provider, arbitrary notices require
                teacher-entered translations.
              </p>
              <div className="back-translation">
                <h3>
                  {selected.backTranslationProvider ===
                  "authored_sample_reference"
                    ? "Authored sample reference · not live back-translation"
                    : selected.backTranslationProvider === "sarvam"
                      ? "Live Sarvam back-translation"
                      : "Back-translation"}
                </h3>
                <p lang={data.sourceLanguage}>
                  {selected.backTranslation ??
                    (source
                      ? "Original language copy; back-translation is not applicable."
                      : "No live back-translation is available. A fluent teacher must review meaning and context.")}
                </p>
                <Button
                  variant="ghost"
                  disabled={
                    busy ||
                    locked ||
                    source ||
                    dirty ||
                    !selected.text ||
                    !data.liveTranslationConfigured
                  }
                  onClick={() =>
                    void action(
                      `/${language}/back-translate`,
                      mutation,
                      "Live back-translation saved; teacher review is required again.",
                    )
                  }
                >
                  Run live back-translation
                </Button>
              </div>
              <Notice
                variant={failed.length ? "warning" : "info"}
                title={
                  ["authored_sample", "demo-fixture"].includes(
                    selected.provider,
                  )
                    ? "Deterministic sample checks · not live AI verification"
                    : "Deterministic critical-information checks"
                }
              >
                {failed.length
                  ? `${failed.length} unresolved critical difference(s). Save corrections before language review.`
                  : "No supported numerical mismatch detected. Meaning and unsupported expressions still need teacher review."}
              </Notice>
              <details className="language-checks">
                <summary>
                  Inspect dates, times, amounts and other numerical checks
                </summary>
                {selected.checks.map((check, index) => (
                  <div key={index} className="language-check-row">
                    <strong>
                      {check.name} · {check.status}
                    </strong>
                    <p>{check.message}</p>
                    {check.status === "failed" && (
                      <>
                        <p>
                          Original:{" "}
                          {check.expected.join(", ") || "None detected"}
                        </p>
                        <p>
                          Compared version:{" "}
                          {check.actual.join(", ") || "None detected"}
                        </p>
                      </>
                    )}
                  </div>
                ))}
              </details>
              <AudioPlayback
                version={selected}
                language={language}
                dirty={dirty}
                busy={busy}
              />
              <div className="panel-actions">
                <Button
                  variant="secondary"
                  disabled={
                    busy ||
                    locked ||
                    dirty ||
                    !selected.text ||
                    failed.length > 0 ||
                    (!data.liveSpeechConfigured &&
                      selected.audioProvider !== "bundled_espeak_ng")
                  }
                  onClick={() =>
                    void action(
                      `/${language}/audio`,
                      mutation,
                      "Audio prepared or reused from cache. Listen and confirm language review again.",
                    )
                  }
                >
                  <RefreshCw size={15} aria-hidden="true" />
                  {data.liveSpeechConfigured
                    ? "Prepare Sarvam audio / reuse cache"
                    : "Reload bundled sample audio"}
                </Button>
              </div>
              {!selected.audioUrl && (
                <p className="field-hint">
                  Stored audio requires Sarvam credentials for arbitrary text.
                  Compatible browser voices are a preview only and are never
                  saved as Sarvam audio.
                </p>
              )}
              <div className="panel-actions">
                <Button
                  disabled={
                    busy ||
                    locked ||
                    !text.trim() ||
                    (!dirty && failed.length > 0)
                  }
                  onClick={() =>
                    void action(
                      `/${language}`,
                      { ...mutation, text, reviewed: true },
                      `${languages[language].name} teacher review saved.`,
                      "PUT",
                    )
                  }
                >
                  <CheckCheck size={16} aria-hidden="true" />
                  {selected.reviewedAt && !dirty
                    ? "Language review confirmed"
                    : "Confirm language review"}
                </Button>
              </div>
              <p className="field-hint">
                By confirming, you have checked meaning and critical values,
                reviewed any warnings, and listened to available audio. Final
                announcement approval remains a separate action.
              </p>
            </>
          )}
        </>
      )}
      {busy && (
        <p role="status">
          Preparing language content… Saved versions remain available if the
          provider fails.
        </p>
      )}
    </Panel>
  );
}

function AudioPlayback({
  version,
  language,
  dirty,
  busy,
}: {
  version: LanguageVersion;
  language: Language;
  dirty: boolean;
  busy: boolean;
}) {
  return (
    <div className="stack">
      <h3>Listen before approval</h3>
      {version.audioUrl && !dirty && (
        <>
          <p className="field-hint">
            {version.audioProvider === "bundled_espeak_ng"
              ? "Bundled eSpeak NG synthetic sample · CC0-1.0 · prerecorded, not Sarvam"
              : `Sarvam-generated WAV · ${version.audioSettings?.model ?? ""} / ${version.audioSettings?.speaker ?? ""}`}{" "}
            · {version.audioDuration?.toFixed(1) ?? "Unknown"} seconds
          </p>
          <audio
            controls
            preload="metadata"
            src={version.audioUrl}
            aria-label={`${languages[language].name} stored announcement audio`}
            key={version.audioUrl}
          />
        </>
      )}
      <BrowserSpeech
        language={language}
        text={version.text ?? ""}
        disabled={dirty || busy}
      />
    </div>
  );
}
