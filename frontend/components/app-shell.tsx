"use client";
import { PREVIEW_MODE } from "../lib/preview/config";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AudioLines,
  Bell,
  BookOpen,
  ChevronRight,
  CircleHelp,
  ClipboardCheck,
  History,
  House,
  LayoutDashboard,
  LogOut,
  Menu,
  PenLine,
  PhoneCall,
  Smartphone,
  Settings2,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { useWorkspace } from "./workspace-provider";
import { Button, Dialog, Notice } from "./ui/primitives";

const navigation = [
  { href: "/dashboard", label: "Overview", Icon: LayoutDashboard },
  { href: "/studio", label: "Announcement studio", Icon: PenLine },
  { href: "/verification", label: "Verification", Icon: ClipboardCheck },
  { href: "/classrooms", label: "Classrooms", Icon: BookOpen },
  { href: "/parents", label: "Parents", Icon: Users },
  { href: "/history", label: "Announcement history", Icon: History },
  { href: "/deliveries", label: "Delivery tracker", Icon: PhoneCall },
  { href: "/simulator", label: "Parent phone simulator", Icon: Smartphone },
  { href: "/settings", label: "Settings & integrations", Icon: Settings2 },
];
export function Brand() {
  return (
    <span className="brand">
      <span className="brand-mark">
        <AudioLines size={23} strokeWidth={1.8} aria-hidden="true" />
      </span>
      <span>
        audire<span className="brand-dot">.</span>
      </span>
    </span>
  );
}
export function DictationHelp() {
  return (
    <ol className="instruction-list">
      <li>
        <strong>Click into the announcement editor.</strong>
        <span>AUDIRE accepts typed, pasted, or externally dictated text.</span>
      </li>
      <li>
        <strong>Activate Wispr Flow on your device.</strong>
        <span>
          Use the shortcut configured in your installed Wispr Flow app.
        </span>
      </li>
      <li>
        <strong>Speak naturally, then review.</strong>
        <span>
          Wispr Flow enters text into the field. Check names, numbers, dates and
          language before continuing.
        </span>
      </li>
    </ol>
  );
}
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { snapshot, workspace, notification, dismissNotification, dirty } =
    useWorkspace();
  const [menu, setMenu] = useState(false),
    [dialog, setDialog] = useState<
      "help" | "notifications" | "profile" | "leave" | null
    >(null);
  const previousPath = useRef(pathname);
  useEffect(() => {
    if (previousPath.current !== pathname) {
      previousPath.current = pathname;
      setMenu(false);
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [pathname]);
  const current =
    pathname === "/demo"
      ? { label: "Guided demo" }
      : navigation.find((item) => item.href === pathname);
  const teacher = snapshot.summary?.teacher_name ?? "Demonstration teacher";
  const nav = (
    <nav aria-label="Main navigation">
      {navigation.map(({ href, label, Icon }, index) => (
        <div key={href}>
          {index === 3 && <p className="nav-group-label">School workspace</p>}
          {index === 7 && <div className="nav-separator" />}
          <Link
            href={href}
            className={`nav-link ${pathname === href ? "active" : ""}`}
            aria-current={pathname === href ? "page" : undefined}
            onClick={() => setMenu(false)}
          >
            <Icon size={18} aria-hidden="true" />
            <span>{label}</span>
            {href === "/studio" && workspace.draft.text && (
              <span className="nav-count" aria-label="Draft available">
                1
              </span>
            )}
          </Link>
        </div>
      ))}
    </nav>
  );
  return (
    <div
      className={`app-shell ${workspace.preferences.compact ? "density-compact" : ""}`}
      data-motion={workspace.preferences.reduceMotion ? "reduce" : "system"}
    >
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <aside className="sidebar">
        <Link
          href="/dashboard"
          className="brand-link"
          aria-label="AUDIRE overview"
        >
          <Brand />
        </Link>
        <div className="school-identity">
          <span className="school-symbol">
            <House size={17} aria-hidden="true" />
          </span>
          <div>
            <strong>Teacher workspace</strong>
            <span>Demonstration school</span>
          </div>
        </div>
        {nav}
        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <ShieldCheck size={18} aria-hidden="true" />
            <p>
              A safe space to explore.
              <br />
              <strong>No live calls.</strong>
            </p>
          </div>
          <Button variant="ghost" onClick={() => setDialog("help")}>
            <CircleHelp size={17} aria-hidden="true" />A little help
          </Button>
          <Link
            className="nav-link"
            href="/"
            onClick={(e) => {
              if (dirty) {
                e.preventDefault();
                setDialog("leave");
              }
            }}
          >
            <LogOut size={17} aria-hidden="true" />
            Welcome screen
          </Link>
          <p className="phase-label">AUDIRE · Phase 07 / 09</p>
        </div>
      </aside>
      <div className="workspace-body">
        <header className="topbar">
          <div className="topbar-context">
            <Button
              variant="ghost"
              className="icon-button mobile-menu"
              onClick={() => setMenu(true)}
              aria-label="Open navigation"
            >
              <Menu size={21} aria-hidden="true" />
            </Button>
            <span className="topbar-school">
              {snapshot.summary?.school.name ?? "AUDIRE"}
            </span>
            <ChevronRight size={14} aria-hidden="true" />
            <span>{current?.label ?? "Workspace"}</span>
          </div>
          <div className="topbar-actions">
            <span className="demo-tag">Teacher demo</span>
            <Button
              variant="ghost"
              className="icon-button"
              onClick={() => setDialog("notifications")}
              aria-label="Open notifications"
            >
              <Bell size={18} aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              className="avatar-button"
              onClick={() => setDialog("profile")}
              aria-label="Open demonstration teacher profile"
            >
              A
            </Button>
          </div>
        </header>
        <div className="demo-strip">
          <span className="demo-indicator" aria-hidden="true" />
          Demonstration workspace
          <span className="demo-strip-description">
            {PREVIEW_MODE ? "Browser-only records. No backend or live calls." : "Persistent demo records. No live calls."}
          </span>
        </div>
        <main id="main-content" tabIndex={-1} className="main-content">
          {notification && (
            <div
              className={`notification notification-${notification.tone}`}
              role="status"
            >
              <span>{notification.message}</span>
              <Button
                variant="ghost"
                className="icon-button"
                onClick={dismissNotification}
                aria-label="Dismiss notification"
              >
                <X size={16} aria-hidden="true" />
              </Button>
            </div>
          )}
          {!snapshot.summary && (
            <Notice variant="warning" title={PREVIEW_MODE ? "Browser preview data unavailable" : "Backend summary unavailable"}>
              You can explore the local interface. School statistics are
              unavailable; no replacement statistics are shown.
            </Notice>
          )}
          {children}
          <footer className="workspace-footer">
            <span>Thoughtfully spoken. Clearly understood.</span>
            <span>English · हिन्दी · ಕನ್ನಡ</span>
          </footer>
        </main>
      </div>
      <Dialog
        open={menu}
        onClose={() => setMenu(false)}
        title="Your workspace"
        className="navigation-dialog"
      >
        {nav}
        <Link
          className="nav-link"
          href="/"
          onClick={(e) => {
            setMenu(false);
            if (dirty) {
              e.preventDefault();
              setDialog("leave");
            }
          }}
        >
          <LogOut size={18} aria-hidden="true" />
          Welcome screen
        </Link>
      </Dialog>
      <Dialog
        open={dialog === "leave"}
        onClose={() => setDialog(null)}
        title="Leave this draft behind?"
        description="There are unsaved changes in this tab. Return to the studio and save, or leave without saving these changes."
      >
        <div className="dialog-actions">
          <Button variant="secondary" onClick={() => setDialog(null)}>
            Stay in workspace
          </Button>
          <Button variant="danger" onClick={() => router.push("/")}>
            Leave without saving
          </Button>
        </div>
      </Dialog>
      <Dialog
        open={dialog === "help"}
        onClose={() => setDialog(null)}
        title="Speak. Review. Connect."
        description="Wispr Flow is an external dictation tool, not an AUDIRE recording service."
      >
        <DictationHelp />
        <Notice>
          No microphone access or Wispr Flow API is used by this interface.
        </Notice>
      </Dialog>
      <Dialog
        open={dialog === "notifications"}
        onClose={() => setDialog(null)}
        title="Notifications"
        description="Your quiet corner for school communication."
      >
        <div className="empty-state">
          <Bell size={24} aria-hidden="true" />
          <h3>You’re all caught up.</h3>
          <p>
            Live delivery notifications will appear after the notification
            service is connected. Local action feedback appears in the
            workspace.
          </p>
        </div>
      </Dialog>
      <Dialog
        open={dialog === "profile"}
        onClose={() => setDialog(null)}
        title="Demonstration teacher"
        description="Password-free demonstration session. Production authentication is not connected."
      >
        <dl className="detail-list">
          <div>
            <dt>Name</dt>
            <dd>{teacher}</dd>
          </div>
          <div>
            <dt>School</dt>
            <dd>{snapshot.summary?.school.name ?? (PREVIEW_MODE ? "Preview storage unavailable" : "Backend unavailable")}</dd>
          </div>
          <div>
            <dt>Timezone</dt>
            <dd>Asia/Kolkata · IST</dd>
          </div>
        </dl>
        <Notice>
          This session is limited to the demonstration school. Production
          authentication remains a later-phase integration.
        </Notice>
      </Dialog>
    </div>
  );
}
