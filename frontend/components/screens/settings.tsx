"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AudioLines,
  Database,
  Languages,
  RefreshCw,
  Save,
  Server,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useWorkspace } from "../workspace-provider";
import {
  Button,
  Dialog,
  Field,
  Input,
  Notice,
  PageHeading,
  PageSkeleton,
  Panel,
  Select,
  StatusBadge,
} from "../ui/primitives";
import { languages } from "../../lib/demo-data";
import { formatTime } from "../../lib/format";
import type { Language } from "../../lib/types";
export default function Settings() {
  const { snapshot, workspace, ready, savePreferences, reset } = useWorkspace();
  const [preferences, setPreferences] = useState(workspace.preferences),
    [confirmReset, setConfirmReset] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const router = useRouter();
  useEffect(() => {
    if (ready) setPreferences(workspace.preferences);
  }, [ready, workspace.preferences]);
  if (!ready) return <PageSkeleton />;
  return (
    <>
      <PageHeading
        eyebrow="Settings & integrations"
        title="A thoughtful setup, from the start."
        description="Your preferences, your school context, and an honest view of what is connected."
      />
      <div className="settings-grid">
        <div className="stack">
          <Panel
            title="Teacher & school"
            description="Read-only demonstration profile."
          >
            <div className="field-grid">
              <Field label="Teacher" htmlFor="teacher-name">
                <Input
                  id="teacher-name"
                  readOnly
                  value={snapshot.summary?.teacher_name ?? "Unavailable"}
                />
              </Field>
              <Field label="Timezone" htmlFor="school-timezone">
                <Input
                  id="school-timezone"
                  readOnly
                  value="Asia/Kolkata · IST"
                />
              </Field>
            </div>
            <Field label="School" htmlFor="school-name">
              <Input
                id="school-name"
                readOnly
                value={snapshot.summary?.school.name ?? "Unavailable"}
              />
            </Field>
            <p className="field-hint">
              You are using a demonstration teacher session. Production account
              management is not connected.
            </p>
          </Panel>
          <Panel
            title="Make yourself comfortable"
            description="These preferences apply only to this browser."
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                savePreferences(preferences);
              }}
            >
              <Field
                label="Default language for new drafts"
                htmlFor="default-language"
              >
                <Select
                  id="default-language"
                  value={preferences.language}
                  onChange={(e) =>
                    setPreferences({
                      ...preferences,
                      language: e.target.value as Language,
                    })
                  }
                >
                  {Object.entries(languages).map(([code, language]) => (
                    <option key={code} value={code}>
                      {language.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <label className="setting-toggle">
                <span>
                  <strong>Compact tables</strong>
                  <small>Use closer row spacing on desktop.</small>
                </span>
                <input
                  type="checkbox"
                  checked={preferences.compact}
                  onChange={(e) =>
                    setPreferences({
                      ...preferences,
                      compact: e.target.checked,
                    })
                  }
                  role="switch"
                />
              </label>
              <label className="setting-toggle">
                <span>
                  <strong>Reduce interface motion</strong>
                  <small>
                    Your device’s reduced-motion preference is always respected.
                  </small>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  checked={preferences.reduceMotion}
                  onChange={(e) =>
                    setPreferences({
                      ...preferences,
                      reduceMotion: e.target.checked,
                    })
                  }
                />
              </label>
              <div className="panel-actions">
                <Button type="submit">
                  <Save size={16} aria-hidden="true" />
                  Save preferences
                </Button>
              </div>
            </form>
          </Panel>
          <Panel
            title="Display preferences"
            description="Reset the display preferences saved on this browser."
          >
            <p className="muted">
              Clearing this workspace leaves the PostgreSQL demonstration
              records untouched.
            </p>
            <div className="panel-actions">
              <Button variant="danger" onClick={() => setConfirmReset(true)}>
                <Trash2 size={16} aria-hidden="true" />
                Reset display preferences
              </Button>
            </div>
          </Panel>
        </div>
        <div className="stack">
          <Panel
            title="Integration status"
            description={`Checked ${formatTime(snapshot.checkedAt)}`}
            action={
              <Button
                variant="ghost"
                className="icon-button"
                disabled={refreshing}
                aria-label="Refresh integration status"
                onClick={() => startRefresh(() => router.refresh())}
              >
                <RefreshCw
                  className={refreshing ? "spinning" : ""}
                  size={17}
                  aria-hidden="true"
                />
              </Button>
            }
          >
            <div className="integration-list">
              <div>
                <Languages size={18} aria-hidden="true" />
                <span>
                  <strong>Translation & audio</strong>
                  <small>
                    Bundled samples/manual editing available. Sarvam
                    configuration and actual source shown per review.
                  </small>
                </span>
                <span className="status status-neutral">Available</span>
              </div>
              {[
                {
                  title: "AUDIRE backend",
                  detail: "Live liveness endpoint",
                  ok: snapshot.backend,
                  Icon: Server,
                },
                {
                  title: "PostgreSQL database",
                  detail: "Readiness & migration check",
                  ok: snapshot.database,
                  Icon: Database,
                },
              ].map(({ title, detail, ok, Icon }) => (
                <div key={title}>
                  <Icon size={18} aria-hidden="true" />
                  <span>
                    <strong>{title}</strong>
                    <small>{detail}</small>
                  </span>
                  <StatusBadge status={ok ? "connected" : "unavailable"} />
                </div>
              ))}
              <div>
                <AudioLines size={18} aria-hidden="true" />
                <span>
                  <strong>Wispr Flow</strong>
                  <small>External app · device setup required</small>
                </span>
                <span className="status status-neutral">External tool</span>
              </div>
              <div>
                <Languages size={18} aria-hidden="true" />
                <span>
                  <strong>Announcement extraction</strong>
                  <small>
                    Local parser available; actual provider shown per review
                  </small>
                </span>
                <span className="status status-neutral">Available</span>
              </div>
              {["Telephony & callbacks"].map((title) => (
                <div key={title}>
                  <Languages size={18} aria-hidden="true" />
                  <span>
                    <strong>{title}</strong>
                    <small>
                      PostgreSQL worker and parent simulator available; live
                      Twilio requires server activation and is unverified
                    </small>
                  </span>
                  <span className="status status-neutral">
                    Simulation ready
                  </span>
                </div>
              ))}
            </div>
          </Panel>
          <Notice title="Credentials stay on the server.">
            Gemini extraction is optional and configured on the server. Local
            processing works without credentials. Sarvam translation and speech
            are optional server integrations. The simulator works without keys;
            live telephony remains explicitly gated and unverified.
          </Notice>
          <div className="settings-principle">
            <ShieldCheck size={23} aria-hidden="true" />
            <h3>Designed for careful communication.</h3>
            <p>
              Review before approval. Consent before delivery. An explicit
              response before acknowledgement.
            </p>
          </div>
        </div>
      </div>
      <Dialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset display preferences?"
        description="This resets language, table density and motion preferences on this browser. All school records and drafts remain in the database."
      >
        <div className="dialog-actions">
          <Button variant="secondary" onClick={() => setConfirmReset(false)}>
            Keep my data
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              reset();
              setConfirmReset(false);
            }}
          >
            Reset preferences
          </Button>
        </div>
      </Dialog>
    </>
  );
}
