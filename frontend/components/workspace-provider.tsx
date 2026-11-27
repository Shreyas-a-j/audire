"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  approve,
  createReview,
  editDraft,
  emptyDraft,
  emptyWorkspace,
  loadSample,
  restoreWorkspace,
  STORAGE_KEY,
} from "../lib/workflow";
import type {
  Draft,
  Preferences,
  Review,
  Snapshot,
  Workspace,
} from "../lib/types";

type Notification = {
  message: string;
  tone: "success" | "warning" | "info";
} | null;
type WorkspaceContext = {
  snapshot: Snapshot;
  workspace: Workspace;
  ready: boolean;
  dirty: boolean;
  notification: Notification;
  notify: (message: string, tone?: "success" | "warning" | "info") => void;
  dismissNotification: () => void;
  updateDraft: (patch: Partial<Omit<Draft, "revision" | "savedAt">>) => void;
  saveDraft: () => void;
  useSample: () => void;
  process: () => void;
  updateReview: (patch: Partial<Review>) => void;
  approveReview: () => void;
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
  const [ready, setReady] = useState(false),
    [dirty, setDirty] = useState(false);
  const [notification, setNotification] = useState<Notification>(null);
  function notify(
    message: string,
    tone: "success" | "warning" | "info" = "success",
  ) {
    setNotification({ message, tone });
  }
  useEffect(() => {
    try {
      setWorkspace(restoreWorkspace(localStorage.getItem(STORAGE_KEY)));
    } catch {
      setNotification({
        message:
          "Saved demo data could not be read. A fresh workspace is open; existing storage has not been overwritten.",
        tone: "warning",
      });
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function save(next: Workspace, message: string) {
    const persisted = {
      ...next,
      draft: {
        ...next.draft,
        savedAt: next.draft.text ? new Date().toISOString() : null,
      },
    };
    setWorkspace(persisted);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
      setDirty(false);
      notify(message);
    } catch {
      setDirty(true);
      notify(
        "Browser storage is unavailable. Your changes remain in this tab only.",
        "warning",
      );
    }
  }
  function updateDraft(patch: Partial<Omit<Draft, "revision" | "savedAt">>) {
    setWorkspace((previous) => editDraft(previous, patch));
    setDirty(true);
  }
  function updateReview(patch: Partial<Review>) {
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
  return (
    <Context.Provider
      value={{
        snapshot,
        workspace,
        ready,
        dirty,
        notification,
        notify,
        dismissNotification: () => setNotification(null),
        updateDraft,
        saveDraft: () =>
          save(
            {
              ...workspace,
              draft: { ...workspace.draft, savedAt: new Date().toISOString() },
            },
            "Draft saved on this browser. It has not been sent to the school database.",
          ),
        useSample: () => {
          setWorkspace((previous) => loadSample(previous));
          setDirty(true);
          notify(
            "Judge’s sample loaded. Review the text, then process the announcement.",
            "info",
          );
        },
        process: () =>
          save(
            {
              ...workspace,
              review: createReview(workspace.draft),
              draft: { ...workspace.draft, savedAt: new Date().toISOString() },
            },
            "Demo review prepared. AI extraction and live delivery remain disconnected.",
          ),
        updateReview,
        approveReview: () => {
          try {
            save(
              approve(workspace, crypto.randomUUID(), new Date().toISOString()),
              "Demo approval saved on this browser. No calls have been placed.",
            );
          } catch (error) {
            notify(
              error instanceof Error
                ? error.message
                : "Approval could not be saved.",
              "warning",
            );
          }
        },
        newDraft: () => {
          setWorkspace((previous) => ({
            ...previous,
            draft: emptyDraft(previous.preferences.language),
            review: null,
          }));
          setDirty(true);
          notify(
            "New draft opened. Saved approval copies are preserved.",
            "info",
          );
        },
        savePreferences: (preferences) =>
          save(
            { ...workspace, preferences },
            "Preferences saved on this browser.",
          ),
        reset: () => {
          try {
            localStorage.removeItem(STORAGE_KEY);
            setWorkspace(emptyWorkspace());
            setDirty(false);
            notify(
              "Local drafts, approval copies and preferences cleared. Backend data is unchanged.",
            );
          } catch {
            notify("Browser storage could not be cleared.", "warning");
          }
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useWorkspace() {
  const value = useContext(Context);
  if (!value) throw new Error("WorkspaceProvider is required.");
  return value;
}
