"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
  type ReactNode,
} from "react";
import {
  emptyDraft,
  emptyWorkspace,
  defaultPreferences,
} from "../lib/workflow";
import { SAMPLE_TEXT, SAMPLE_TITLE } from "../lib/demo-data";
import { PREVIEW_MODE, previewCopy } from "../lib/preview/config";
import { browserPreviewSnapshot } from "../lib/preview/storage";
import { apiRequest } from "../lib/api-client";
import type {
  ApiAnnouncement,
  ApiClassroom,
  ApiParent,
} from "../lib/api-types";
import type {
  Draft,
  Preferences,
  Review,
  Snapshot,
  Workspace,
} from "../lib/types";

const ACTIVE_KEY = PREVIEW_MODE
  ? "audire:preview:active-announcement"
  : "audire:phase3:active-announcement";
const PREFERENCES_KEY = PREVIEW_MODE
  ? "audire:preview:preferences"
  : "audire:phase3:preferences";
type Notification = {
  message: string;
  tone: "success" | "warning" | "info";
} | null;
type WorkspaceContext = {
  snapshot: Snapshot;
  workspace: Workspace;
  ready: boolean;
  dirty: boolean;
  busy: boolean;
  loadError: string | null;
  classrooms: ApiClassroom[];
  parents: ApiParent[];
  announcements: ApiAnnouncement[];
  activeAnnouncement: ApiAnnouncement | null;
  refreshData: () => Promise<void>;
  openAnnouncement: (id: string) => Promise<boolean>;
  notification: Notification;
  notify: (message: string, tone?: "success" | "warning" | "info") => void;
  dismissNotification: () => void;
  updateDraft: (patch: Partial<Omit<Draft, "revision" | "savedAt">>) => void;
  saveDraft: () => Promise<boolean>;
  useSample: () => void;
  process: () => Promise<boolean>;
  updateReview: (patch: Partial<Review>) => void;
  saveReview: () => Promise<boolean>;
  approveReview: () => Promise<boolean>;
  duplicateAnnouncement: (id: string) => Promise<boolean>;
  archiveAnnouncement: (id: string) => Promise<boolean>;
  cancelAnnouncement: (id: string, revision: number) => Promise<boolean>;
  newDraft: () => void;
  savePreferences: (preferences: Preferences) => void;
  reset: () => void;
};
const Context = createContext<WorkspaceContext | null>(null);
export function WorkspaceProvider({
  snapshot,
  children,
}: {
  snapshot: Snapshot;
  children: ReactNode;
}) {
  const [workspace, setWorkspace] = useState(emptyWorkspace);
  const [classrooms, setClassrooms] = useState<ApiClassroom[]>([]),
    [parents, setParents] = useState<ApiParent[]>([]),
    [announcements, setAnnouncements] = useState<ApiAnnouncement[]>([]);
  const [activeAnnouncement, setActiveAnnouncement] =
    useState<ApiAnnouncement | null>(null);
  const [ready, setReady] = useState(false),
    [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState(false),
    [loadError, setLoadError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const [notification, setNotification] = useState<Notification>(null);
  function notify(
    message: string,
    tone: "success" | "warning" | "info" = "success",
  ) {
    setNotification({ message: previewCopy(message), tone });
  }
  function remember(id: string | null) {
    try {
      if (id) localStorage.setItem(ACTIVE_KEY, id);
      else localStorage.removeItem(ACTIVE_KEY);
    } catch {
      /* The database remains authoritative when browser storage is disabled. */
    }
  }
  function apply(record: ApiAnnouncement) {
    const {
      id: _id,
      status: _status,
      isArchived: _archived,
      recipientCount: _count,
      review,
      ...draft
    } = record;
    setWorkspace((previous) => ({ ...previous, draft, review }));
    setActiveAnnouncement(record);
    setDirty(false);
    remember(record.id);
    setAnnouncements((previous) => [
      record,
      ...previous.filter((item) => item.id !== record.id),
    ]);
  }
  async function refreshData() {
    const [rooms, contacts, records] = await Promise.all([
      apiRequest<ApiClassroom[]>("/classrooms"),
      apiRequest<ApiParent[]>("/parents"),
      apiRequest<ApiAnnouncement[]>("/announcements"),
    ]);
    setClassrooms(rooms);
    setParents(contacts);
    setAnnouncements(records);
    setLoadError(null);
  }
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const [rooms, contacts, records] = await Promise.all([
          apiRequest<ApiClassroom[]>("/classrooms"),
          apiRequest<ApiParent[]>("/parents"),
          apiRequest<ApiAnnouncement[]>("/announcements"),
        ]);
        if (!live) return;
        setClassrooms(rooms);
        setParents(contacts);
        setAnnouncements(records);
        let preferences = { ...defaultPreferences };
        let currentId: string | null = null;
        try {
          currentId = localStorage.getItem(ACTIVE_KEY);
          const parsed: unknown = JSON.parse(
            localStorage.getItem(PREFERENCES_KEY) ?? "null",
          );
          if (parsed && typeof parsed === "object") {
            const p = parsed as Record<string, unknown>;
            if (
              ["en", "hi", "kn"].includes(String(p.language)) &&
              typeof p.compact === "boolean" &&
              typeof p.reduceMotion === "boolean"
            )
              preferences = p as Preferences;
          }
        } catch {
          /* Local preferences are optional; no announcement content is restored from browser storage. */
        }
        const current = records.find(
          (item) => item.id === currentId && !item.isArchived,
        );
        setWorkspace((previous) => ({
          ...previous,
          preferences,
          draft: current
            ? draftFromRecord(current)
            : {
                ...emptyDraft(preferences.language),
                classroomIds: rooms
                  .filter((r) => !r.isArchived)
                  .slice(0, 1)
                  .map((r) => r.id),
              },
          review: current?.review ?? null,
        }));
        setActiveAnnouncement(current ?? null);
      } catch (error) {
        if (live)
          setLoadError(
            error instanceof Error
              ? error.message
              : "School records could not be loaded.",
          );
      } finally {
        if (live) setReady(true);
      }
    })();
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function updateDraft(patch: Partial<Omit<Draft, "revision" | "savedAt">>) {
    if (inFlight.current) return;
    setWorkspace((previous) => {
      const draft = { ...previous.draft, ...patch, savedAt: null };
      draft.recipientIds = draft.recipientIds.filter((id) =>
        parents.some(
          (parent) =>
            parent.id === id &&
            parent.classroomIds.some((room) =>
              draft.classroomIds.includes(room),
            ),
        ),
      );
      return { ...previous, draft, review: null };
    });
    setDirty(true);
  }
  async function persistDraft(): Promise<ApiAnnouncement> {
    const draft = workspace.draft;
    const payload = {
      title: draft.title,
      text: draft.text,
      classroomIds: draft.classroomIds,
      audience: draft.audience,
      recipientIds: draft.recipientIds,
      priority: draft.priority,
      language: draft.language,
      ...(activeAnnouncement ? { revision: draft.revision } : {}),
    };
    if (
      activeAnnouncement &&
      JSON.stringify(payload) ===
        JSON.stringify({
          title: activeAnnouncement.title,
          text: activeAnnouncement.text,
          classroomIds: activeAnnouncement.classroomIds,
          audience: activeAnnouncement.audience,
          recipientIds: activeAnnouncement.recipientIds,
          priority: activeAnnouncement.priority,
          language: activeAnnouncement.language,
          revision: activeAnnouncement.revision,
        })
    )
      return activeAnnouncement;
    const record = await apiRequest<ApiAnnouncement>(
      activeAnnouncement
        ? `/announcements/${activeAnnouncement.id}`
        : "/announcements",
      {
        method: activeAnnouncement ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      },
    );
    apply(record);
    // Classroom links initialize new drafts. Once saved, refresh must reopen
    // this record rather than run that initialization again.
    if (window.location.pathname === "/studio") {
      const url = new URL(window.location.href);
      url.searchParams.delete("classroom");
      url.searchParams.set("id", record.id);
      window.history.replaceState(window.history.state, "", url);
    }
    return record;
  }
  async function mutate(action: () => Promise<void>, message: string) {
    if (inFlight.current) return false;
    inFlight.current = true;
    setBusy(true);
    try {
      await action();
      notify(message);
      return true;
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "The change could not be saved.",
        "warning",
      );
      return false;
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  function updateReview(patch: Partial<Review>) {
    if (inFlight.current) return;
    setWorkspace((previous) =>
      previous.review
        ? {
            ...previous,
            review: {
              ...previous.review,
              ...patch,
              checks: patch.checks ?? {
                details: false,
                numbers: false,
                audience: false,
                language: false,
              },
              approvedAt: null,
            },
          }
        : previous,
    );
    setDirty(true);
  }
  async function openAnnouncement(id: string) {
    return mutate(async () => {
      apply(await apiRequest<ApiAnnouncement>(`/announcements/${id}`));
    }, previewCopy("Announcement opened from the school database."));
  }
  function freshDraft(sample = false) {
    if (inFlight.current) return;
    const ids = classrooms
      .filter((room) => !room.isArchived)
      .slice(0, 1)
      .map((room) => room.id);
    setWorkspace((previous) => ({
      ...previous,
      draft: {
        ...emptyDraft(previous.preferences.language),
        classroomIds: ids,
        ...(sample
          ? { title: SAMPLE_TITLE, text: SAMPLE_TEXT, language: "en" as const }
          : {}),
      },
      review: null,
    }));
    setActiveAnnouncement(null);
    remember(null);
    setDirty(true);
    if (sample)
      notify(
        "Sample text loaded. Event details must still be manually verified.",
        "info",
      );
  }
  return (
    <Context.Provider
      value={{
        snapshot:
          PREVIEW_MODE && ready
            ? (browserPreviewSnapshot() ?? { ...snapshot, summary: null })
            : snapshot,
        workspace,
        ready,
        dirty,
        busy,
        loadError,
        classrooms,
        parents,
        announcements,
        activeAnnouncement,
        notification,
        notify,
        refreshData,
        openAnnouncement,
        dismissNotification: () => setNotification(null),
        updateDraft,
        updateReview,
        saveDraft: () =>
          mutate(async () => {
            await persistDraft();
          }, previewCopy("Draft saved to the school database.")),
        process: () =>
          mutate(async () => {
            const saved = await persistDraft();
            if (
              saved.status === "review_required" ||
              saved.status === "approved"
            ) {
              apply(saved);
              return;
            }
            apply(
              await apiRequest<ApiAnnouncement>(
                `/announcements/${saved.id}/process`,
                {
                  method: "POST",
                  body: JSON.stringify({ revision: saved.revision }),
                },
              ),
            );
          }, "Announcement saved and opened for manual verification. Provider mode and verification results are shown on the review screen."),
        saveReview: () =>
          mutate(async () => {
            if (!activeAnnouncement || !workspace.review)
              throw new Error(
                "Process and save the announcement before reviewing.",
              );
            apply(
              await apiRequest<ApiAnnouncement>(
                `/announcements/${activeAnnouncement.id}/review`,
                {
                  method: "PUT",
                  body: JSON.stringify({
                    revision: workspace.draft.revision,
                    review: workspace.review,
                  }),
                },
              ),
            );
          }, "Verification saved and deterministic source checks recalculated."),
        approveReview: () =>
          mutate(async () => {
            if (!activeAnnouncement || !workspace.review)
              throw new Error("No announcement is ready for approval.");
            apply(
              await apiRequest<ApiAnnouncement>(
                `/announcements/${activeAnnouncement.id}/approve`,
                {
                  method: "POST",
                  body: JSON.stringify({
                    revision: workspace.draft.revision,
                    review: workspace.review,
                  }),
                },
              ),
            );
          }, "Teacher approval saved. Dispatch remains a separate explicit action."),
        duplicateAnnouncement: (id) =>
          mutate(async () => {
            apply(
              await apiRequest<ApiAnnouncement>(
                `/announcements/${id}/duplicate`,
                { method: "POST", body: "{}" },
              ),
            );
          }, previewCopy("A new draft copy was saved to the school database.")),
        archiveAnnouncement: (id) =>
          mutate(async () => {
            await apiRequest<ApiAnnouncement>(`/announcements/${id}/archive`, {
              method: "POST",
              body: "{}",
            });
            await refreshData();
            if (activeAnnouncement?.id === id) {
              setActiveAnnouncement(null);
              remember(null);
              setWorkspace((previous) => ({
                ...previous,
                draft: {
                  ...emptyDraft(previous.preferences.language),
                  classroomIds: classrooms
                    .filter((r) => !r.isArchived)
                    .slice(0, 1)
                    .map((r) => r.id),
                },
                review: null,
              }));
              setDirty(false);
            }
          }, "Completed announcement archived. Its history is preserved."),
        cancelAnnouncement: (id, revision) =>
          mutate(async () => {
            apply(
              await apiRequest<ApiAnnouncement>(`/announcements/${id}/cancel`, {
                method: "POST",
                body: JSON.stringify({ revision }),
              }),
            );
          }, "Announcement cancelled. Delivery history is retained."),
        newDraft: () => freshDraft(),
        useSample: () => freshDraft(true),
        savePreferences: (preferences) => {
          setWorkspace((previous) => ({ ...previous, preferences }));
          try {
            localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
            notify("Preferences saved on this browser.");
          } catch {
            notify(
              "Preferences remain in this tab because browser storage is unavailable.",
              "warning",
            );
          }
        },
        reset: () => {
          try {
            localStorage.removeItem(PREFERENCES_KEY);
            setWorkspace((previous) => ({
              ...previous,
              preferences: { ...defaultPreferences },
            }));
            notify(
              "Browser preferences cleared. School drafts, approvals and records are unchanged.",
            );
          } catch {
            notify("Browser preferences could not be cleared.", "warning");
          }
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}
function draftFromRecord(record: ApiAnnouncement): Draft {
  return {
    title: record.title,
    text: record.text,
    classroomIds: record.classroomIds,
    audience: record.audience,
    recipientIds: record.recipientIds,
    priority: record.priority,
    language: record.language,
    revision: record.revision,
    savedAt: record.savedAt,
  };
}
export function useWorkspace() {
  const context = useContext(Context);
  if (!context) throw new Error("WorkspaceProvider is required.");
  return context;
}
