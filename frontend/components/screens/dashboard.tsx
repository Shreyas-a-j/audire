"use client";
import { previewCopy } from "../../lib/preview/config";
import Link from "next/link";
import CommunicationAnalytics from "../communication-analytics";
import { DemoEntry } from "../demo-entry";

import {
  ArrowRight,
  CheckCheck,
  FileText,
  PenLine,
  Users,
} from "lucide-react";
import { useWorkspace } from "../workspace-provider";
import {
  Button,
  ButtonLink,
  Notice,
  PageSkeleton,
  EmptyState,
  PageHeading,
  Panel,
  PreviewLabel,
  StatusBadge,
} from "../ui/primitives";
import { languages } from "../../lib/demo-data";
import type { Language } from "../../lib/types";
export default function Dashboard() {
  const {
    snapshot,
    classrooms,
    parents,
    announcements,
    ready,
    loadError,
    refreshData,
  } = useWorkspace();
  if (!ready) return <PageSkeleton />;
  if (loadError)
    return (
      <Notice variant="warning" title="School records could not be loaded">
        {loadError}
        <Button onClick={() => void refreshData()}>Try again</Button>
      </Notice>
    );
  const recent = announcements.filter((item) => !item.isArchived).slice(0, 3);
  const s = snapshot.summary;
  return (
    <>
      <PageHeading
        eyebrow="School overview"
        title="Your school, connected."
        description="A little clarity for every family. A quieter day for you."
        action={
          <ButtonLink href="/studio">
            <PenLine size={17} aria-hidden="true" />
            New announcement
          </ButtonLink>
        }
      />
      <div className="overview-meta">
        <span>
          <Users size={15} aria-hidden="true" />
          {s
            ? `${parents.length} parent profiles · ${classrooms.filter((room) => !room.isArchived).length} active classrooms`
            : "School counts unavailable"}
        </span>
        <PreviewLabel>Demonstration school records</PreviewLabel>
      </div>
      <div className="source-strip">
        <span>
          New to AUDIRE? Follow a saved sample from dictation to
          acknowledgement.
        </span>
        <DemoEntry />
      </div>
      <CommunicationAnalytics />
      <div className="compose-invitation">
        <div className="invitation-icon">
          <PenLine size={23} aria-hidden="true" />
        </div>
        <div>
          <p className="eyebrow">Start with your voice</p>
          <h2>What would you like parents to know?</h2>
          <p>
            A meeting, a reminder, a small celebration. Make it easy to
            understand.
          </p>
        </div>
        <ButtonLink href="/studio" variant="secondary">
          Open the studio <ArrowRight size={16} aria-hidden="true" />
        </ButtonLink>
      </div>
      <div className="dashboard-columns">
        <Panel
          title="Recent announcements"
          description={previewCopy("The latest fictional records from your school database.")}
          action={
            <Link className="text-link" href="/history">
              View history <ArrowRight size={14} aria-hidden="true" />
            </Link>
          }
        >
          {recent.length ? (
            <div className="journal-list">
              {recent.map((item, i) => (
                <Link
                  href="/history"
                  className="journal-row"
                  key={`${item.title}-${i}`}
                >
                  <span className="journal-icon">
                    <FileText size={18} aria-hidden="true" />
                  </span>
                  <div>
                    <strong>{item.title}</strong>
                    <p>
                      {item.classroomIds
                        .map(
                          (id) =>
                            classrooms.find((room) => room.id === id)?.name ??
                            "Archived classroom",
                        )
                        .join(", ")}
                    </p>
                  </div>
                  <StatusBadge status={item.status} />
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No announcements to show"
              description="Create a notice in the studio or start the guided sample."
            />
          )}
        </Panel>
        <Panel
          title="Every family, in their language"
          description="Stored parent language preferences."
        >
          <div className="language-breakdown">
            {(["en", "hi", "kn"] as Language[]).map((code) => {
              const count = parents.filter(
                (parent) => parent.language === code,
              ).length;
              return (
                <div key={code}>
                  <div>
                    <strong lang={code}>{languages[code].native}</strong>
                    <span>{code !== "en" && languages[code].name}</span>
                    <b>
                      {count ?? "—"} <small>parents</small>
                    </b>
                  </div>
                  <div className="language-track" aria-hidden="true">
                    <span
                      style={{
                        width:
                          s && count !== undefined
                            ? `${Math.min(100, (count / Math.max(1, parents.length)) * 100)}%`
                            : "0%",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <p className="panel-footnote">
            Understanding starts with a familiar language.
          </p>
        </Panel>
      </div>
      <div className="quiet-reminder">
        <CheckCheck size={19} aria-hidden="true" />
        <p>
          <strong>Answered is not acknowledged.</strong> A parent answering a
          call is a connection. Their explicit confirmation is an
          acknowledgement.
        </p>
        <Link href="/deliveries" className="text-link">
          Explore delivery states <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>
    </>
  );
}
