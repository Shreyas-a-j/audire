"use client";
import { Headphones, Languages } from "lucide-react";
import {
  Button,
  EmptyState,
  Field,
  Input,
  Panel,
  Select,
} from "./ui/primitives";
import { absoluteEventTime } from "../lib/workflow";
import type { Language, Review } from "../lib/types";

export function EventInformation({
  review,
  onChange,
}: {
  review: Review;
  onChange: (patch: Partial<Review>) => void;
}) {
  const absolute = absoluteEventTime(review.date, review.time);
  return (
    <Panel
      title="Event information"
      description={
        review.mode === "sample"
          ? "Authored sample details. Check them against the original."
          : "Extracted suggestions require teacher confirmation. Blank fields are unknown; correct them manually."
      }
    >
      <div className="field-grid">
        {(
          [
            ["extractedTitle", "Extracted title"],
            ["eventType", "Event type"],
            ["targetClassroom", "Target classroom identifier"],
            ["deadline", "Deadline · ISO date or blank"],
            ["amounts", "Amounts and currencies"],
            ["parentAction", "Required parent action"],
          ] as const
        ).map(([key, label]) => (
          <Field key={key} label={label} htmlFor={`extracted-${key}`}>
            <Input
              id={`extracted-${key}`}
              value={review[key] ?? ""}
              onChange={(e) => onChange({ [key]: e.target.value })}
            />
          </Field>
        ))}
        <Field label="Extracted priority" htmlFor="extracted-priority">
          <Select
            id="extracted-priority"
            value={review.priority ?? ""}
            onChange={(e) =>
              onChange({
                priority: (e.target.value || null) as Review["priority"],
              })
            }
          >
            <option value="">Unknown · confirm manually</option>
            <option value="standard">Standard</option>
            <option value="important">Important</option>
            <option value="urgent">Urgent</option>
          </Select>
        </Field>
        <Field label="Event or purpose" htmlFor="event-name" required>
          <Input
            id="event-name"
            value={review.event}
            onChange={(e) => onChange({ event: e.target.value })}
            required
          />
        </Field>
        <Field label="Location" htmlFor="event-location" required>
          <Input
            id="event-location"
            value={review.location}
            onChange={(e) => onChange({ location: e.target.value })}
            required
          />
        </Field>
        <Field label="Absolute date" htmlFor="event-date" required>
          <Input
            type="date"
            id="event-date"
            value={review.date}
            onInput={(e) => onChange({ date: e.currentTarget.value })}
            onChange={(e) => onChange({ date: e.target.value })}
            required
          />
        </Field>
        <Field label="Time · IST (UTC+05:30)" htmlFor="event-time" required>
          <Input
            type="time"
            id="event-time"
            value={review.time}
            onInput={(e) => onChange({ time: e.currentTarget.value })}
            onChange={(e) => onChange({ time: e.target.value })}
            required
          />
        </Field>
      </div>
      <div className="absolute-date">
        {absolute ??
          "Choose a valid date and time. Relative dates such as “tomorrow” need confirmation."}
      </div>
      <Field
        label="Critical numbers & dates to check"
        htmlFor="event-numbers"
        required
        hint="Include amounts, durations, room numbers, deadlines, and every date mentioned."
      >
        <Input
          id="event-numbers"
          value={review.numbers}
          onChange={(e) => onChange({ numbers: e.target.value })}
          placeholder="List critical details, or enter “None”"
          aria-describedby="event-numbers-hint"
          required
        />
      </Field>
    </Panel>
  );
}
export function OriginalAnnouncement({
  text,
  language,
}: {
  text: string;
  language: Language;
}) {
  return (
    <Panel
      title="Original announcement"
      description="Your source of truth. Return to the studio to change the message."
    >
      <p className="original-announcement" lang={language}>
        {text}
      </p>
    </Panel>
  );
}
export function TranslationComparison({
  text,
  backTranslation,
  language,
  languageCode,
  isOriginal,
}: {
  text?: string;
  backTranslation?: string;
  language: string;
  languageCode: Language;
  isOriginal?: boolean;
}) {
  if (!text)
    return (
      <EmptyState
        title="Translation integration pending"
        description="This announcement has not been translated. Translation and back-translation services are pending integration."
      />
    );
  return (
    <div className="translation-comparison">
      <div>
        <p className="eyebrow">
          <Languages size={14} aria-hidden="true" />
          {isOriginal ? "Original language" : `${language} · authored sample`}
        </p>
        <p className="translation-text" lang={languageCode}>
          {text}
        </p>
      </div>
      <div className="back-translation" lang="en">
        <p className="eyebrow">Back-translation comparison</p>
        <p>
          {isOriginal
            ? "This is the original announcement; a back-translation has not been generated."
            : backTranslation}
        </p>
        <p className="field-hint">
          Translation and back-translation will be generated only after their
          provider integration is implemented.
        </p>
      </div>
    </div>
  );
}
export function AudioPreview() {
  return (
    <div className="audio-preview">
      <span className="audio-icon">
        <Headphones size={20} aria-hidden="true" />
      </span>
      <div>
        <strong>Listen before it leaves school.</strong>
        <p id="audio-pending">
          Speech generation is pending. No audio has been generated.
        </p>
      </div>
      <Button variant="secondary" disabled aria-describedby="audio-pending">
        Audio preview · pending
      </Button>
    </div>
  );
}
