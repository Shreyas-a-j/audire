"use client";

import Link from "next/link";
import {
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCheck,
  Circle,
  Clock3,
  Info,
  Phone,
  PhoneCall,
  PhoneMissed,
  PhoneOff,
  RotateCcw,
  X,
} from "lucide-react";

export function Button({
  variant = "primary",
  className = "",
  children,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  children: ReactNode;
}) {
  return (
    <button
      type={type}
      className={`button button-${variant} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
export function ButtonLink({
  href,
  children,
  variant = "primary",
  className = "",
}: {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary" | "ghost";
  className?: string;
}) {
  return (
    <Link href={href} className={`button button-${variant} ${className}`}>
      {children}
    </Link>
  );
}
export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`input ${props.className ?? ""}`} />;
}
export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...props} className={`input select ${props.className ?? ""}`} />
  );
}
export function Field({
  label,
  htmlFor,
  hint,
  required,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="field">
      <label htmlFor={htmlFor}>
        {label}
        {required && (
          <span aria-hidden="true" className="required">
            {" "}
            *
          </span>
        )}
      </label>
      {children}
      {hint && (
        <p className="field-hint" id={`${htmlFor}-hint`}>
          {hint}
        </p>
      )}
    </div>
  );
}
export function Notice({
  children,
  variant = "info",
  title,
}: {
  children: ReactNode;
  variant?: "info" | "warning" | "success";
  title?: string;
}) {
  const Icon =
    variant === "warning" ? AlertCircle : variant === "success" ? Check : Info;
  return (
    <div className={`notice notice-${variant}`}>
      <Icon size={18} aria-hidden="true" />
      <div>
        {title && <strong>{title}</strong>}
        <div>{children}</div>
      </div>
    </div>
  );
}
const statusMap = {
  pending: { label: "Pending", Icon: Clock3, tone: "neutral" },
  dialling: { label: "Dialling", Icon: PhoneCall, tone: "blue" },
  ringing: { label: "Ringing", Icon: PhoneCall, tone: "blue" },
  no_answer: { label: "No answer", Icon: PhoneMissed, tone: "amber" },
  declined: { label: "Call declined", Icon: PhoneOff, tone: "amber" },
  dispatching: { label: "Dispatching", Icon: PhoneCall, tone: "blue" },
  approved: { label: "Approved", Icon: CheckCheck, tone: "green" },
  answered: { label: "Answered", Icon: Phone, tone: "blue" },
  acknowledged: { label: "Acknowledged", Icon: CheckCheck, tone: "green" },
  unanswered: { label: "Unanswered", Icon: PhoneMissed, tone: "amber" },
  failed: { label: "Failed", Icon: PhoneOff, tone: "red" },
  callback_requested: {
    label: "Callback requested",
    Icon: RotateCcw,
    tone: "amber",
  },
  awaiting: { label: "Awaiting response", Icon: Circle, tone: "neutral" },
  awaiting_verification: {
    label: "Needs verification",
    Icon: Info,
    tone: "amber",
  },
  verified: { label: "Verified", Icon: Check, tone: "green" },
  scheduled: { label: "Scheduled", Icon: Clock3, tone: "blue" },
  cancelled: { label: "Cancelled", Icon: X, tone: "neutral" },
  completed: { label: "Completed", Icon: Check, tone: "neutral" },
  approved_demo: { label: "Demo approved", Icon: CheckCheck, tone: "green" },
  draft: { label: "Draft", Icon: Circle, tone: "neutral" },
  granted: { label: "Demo consent", Icon: Check, tone: "green" },
  unknown: { label: "Consent unknown", Icon: AlertCircle, tone: "amber" },
  connected: { label: "Available", Icon: Check, tone: "green" },
  unavailable: { label: "Unavailable", Icon: AlertCircle, tone: "red" },
} as const;
export type Status = keyof typeof statusMap;
export function StatusBadge({ status }: { status: string }) {
  const { label, Icon, tone } = Object.prototype.hasOwnProperty.call(
    statusMap,
    status,
  )
    ? statusMap[status as Status]
    : { label: status.replaceAll("_", " "), Icon: Circle, tone: "neutral" };
  return (
    <span className={`status status-${tone}`}>
      <Icon size={13} aria-hidden="true" />
      {label}
    </span>
  );
}
export function PreviewLabel({
  children = "Local interface preview · fictional data",
}: {
  children?: ReactNode;
}) {
  return (
    <span className="source-label">
      <span aria-hidden="true" />
      {children}
    </span>
  );
}
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <Info size={22} aria-hidden="true" />
      </div>
      <h2>{title}</h2>
      <p>{description}</p>
      {action}
    </div>
  );
}
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  className = "",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId(),
    descriptionId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !open) return;
    const previous =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    dialog.showModal();
    return () => {
      dialog.close();
      if (previous?.isConnected && !previous.matches(":disabled"))
        previous.focus({ preventScroll: true });
      else
        document
          .querySelector<HTMLElement>("[data-page-title]")
          ?.focus({ preventScroll: true });
    };
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={`dialog ${className}`}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const controls = Array.from(
          event.currentTarget.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]',
          ),
        ).filter((element) => element.getClientRects().length > 0);
        const first = controls[0],
          last = controls[controls.length - 1];
        if (!first) {
          event.preventDefault();
          return;
        }
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="dialog-heading">
        <h2 id={titleId}>{title}</h2>
        <Button
          variant="ghost"
          className="icon-button"
          onClick={onClose}
          aria-label="Close dialog"
        >
          <X size={20} aria-hidden="true" />
        </Button>
      </div>
      {description && (
        <p className="dialog-description" id={descriptionId}>
          {description}
        </p>
      )}
      {children}
    </dialog>
  );
}
export function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      heading.current?.focus({ preventScroll: true }),
    );
    return () => cancelAnimationFrame(frame);
  }, [title]);
  return (
    <div className="page-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1 ref={heading} tabIndex={-1} data-page-title>
          {title}
        </h1>
        <p className="page-description">{description}</p>
      </div>
      {action && <div className="heading-action">{action}</div>}
    </div>
  );
}
export function Panel({
  title,
  description,
  children,
  action,
  className = "",
}: {
  title: string;
  description?: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel ${className}`}>
      <div className="panel-heading">
        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Skeleton({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`skeleton ${className}`} />;
}
export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading workspace">
      <span className="sr-only" role="status">
        Loading workspace…
      </span>
      <Skeleton className="skeleton-eyebrow" />
      <Skeleton className="skeleton-heading" />
      <div className="stats-grid">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="skeleton-stat" />
        ))}
      </div>
      <Skeleton className="skeleton-panel" />
    </div>
  );
}
export function Arrow() {
  return <ArrowRight size={16} aria-hidden="true" />;
}
