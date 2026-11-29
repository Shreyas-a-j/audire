"use client";
import { previewCopy } from "../../lib/preview/config";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { apiRequest } from "../../lib/api-client";
import type { ApiAnnouncement } from "../../lib/api-types";
import {
  Button,
  ButtonLink,
  Notice,
  PageHeading,
  PageSkeleton,
  StatusBadge,
} from "../ui/primitives";
export default function DemoGuide() {
  const id = useSearchParams().get("id");
  const [record, setRecord] = useState<ApiAnnouncement | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    if (id)
      void apiRequest<ApiAnnouncement>(`/announcements/${id}`)
        .then((row) => {
          if (active) setRecord(row);
        })
        .catch((reason) => {
          if (active) setError(reason.message);
        });
    return () => {
      active = false;
    };
  }, [id]);
  if (!id)
    return (
      <Notice title="Start a guided sample">
        <p>Open the welcome page to load a saved sample workflow.</p>
        <ButtonLink href="/">Welcome</ButtonLink>
      </Notice>
    );
  if (error)
    return (
      <Notice variant="warning">
        {error}
        <Button onClick={() => location.reload()}>Try again</Button>
      </Notice>
    );
  if (!record) return <PageSkeleton />;
  const currentStep =
    record.status === "draft"
      ? 0
      : record.status === "review_required"
        ? 1
        : record.status === "approved"
          ? 2
          : 3;
  const steps = [
    {
      title: "Compose with your voice",
      detail:
        "A dated sample and up to three consented fictional parents are already selected. Read it or try Wispr Flow in the normal editor; changing sample wording may require manual translations and provider audio.",
      href: `/studio?id=${id}`,
      action: "Open sample in studio",
    },
    {
      title: "Process, review and approve",
      detail:
        "In the studio, press Process announcement. Then check extracted facts, listen to and confirm each required language, tick the four teacher checks and approve. Nothing is approved automatically.",
      href: `/verification?id=${id}`,
      action: "Review saved verification",
    },
    {
      title: "Queue multilingual simulated calls",
      detail:
        previewCopy("After approval, queue simulated calls in Delivery tracker. Current approval, language review, audio and consent are checked by the backend."),
      href: `/deliveries?announcementId=${id}`,
      action: "Open delivery tracker",
    },
    {
      title: "Be the parent, then see the response",
      detail:
        "Select a parent, answer and press Play. Key 1 acknowledges, 2 repeats, 3 requests a callback. End without a key to leave acknowledgement pending. Overview shows the saved results.",
      href: `/simulator?announcementId=${id}`,
      action: "Open simulated phone",
    },
  ];
  return (
    <>
      <PageHeading
        eyebrow="Guided demonstration · no keys needed"
        title="From a teacher’s words to a parent’s response."
        description="Teachers prepare one notice. Families hear it in a familiar language and explicitly confirm receipt."
        action={
          <ButtonLink href="/dashboard" variant="secondary">
            Teacher dashboard
          </ButtonLink>
        }
      />
      <Notice title="Your saved sample is ready">
        <strong>{record.title}</strong> · revision {record.revision} ·{" "}
        <StatusBadge status={record.status} />
        <p>{previewCopy(" This is simulation using fictional profiles and labelled bundled audio. No real call or recording occurs. Progress is stored in PostgreSQL. ")}</p>
      </Notice>
      <ol className="demo-guide">
        {steps.map((step, index) => (
          <li
            key={step.title}
            aria-current={index === currentStep ? "step" : undefined}
          >
            <span className="guide-number" aria-hidden="true">
              0{index + 1}
            </span>
            <div>
              <h2>{step.title}</h2>
              <p>{step.detail}</p>
              <ButtonLink
                variant={index === currentStep ? "primary" : "secondary"}
                href={step.href}
              >
                {step.action}
              </ButtonLink>
            </div>
          </li>
        ))}
      </ol>
      <Notice title="Using Wispr Flow">
        Install and activate Wispr Flow separately, focus AUDIRE’s text editor,
        then use your configured dictation shortcut. It enters text into the
        field; AUDIRE does not use an invented Wispr API or request microphone
        access.
      </Notice>
    </>
  );
}
