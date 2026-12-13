import type { ComponentType } from "react";
import {
  AlertIcon,
  CheckCircleIcon,
  InfoIcon,
  Spinner,
  XCircleIcon,
  XIcon,
  type IconProps,
} from "@/app/components/icons";

export type StatusKind = "success" | "error" | "warning" | "info";

export interface StatusMessage {
  kind: StatusKind;
  text: string;
}

const STYLES: Record<StatusKind, { icon: ComponentType<IconProps>; iconClass: string; title: string }> = {
  success: { icon: CheckCircleIcon, iconClass: "text-emerald-400", title: "Done" },
  error: { icon: XCircleIcon, iconClass: "text-red-400", title: "Something went wrong" },
  warning: { icon: AlertIcon, iconClass: "text-amber-400", title: "Heads up" },
  info: { icon: InfoIcon, iconClass: "text-violet-400", title: "Working on it" },
};

/** A toast in the corner. Stays until you close it or a new message replaces it. */
export function StatusBanner({
  status,
  onDismiss,
}: {
  status: StatusMessage | null;
  onDismiss: () => void;
}) {
  if (!status) return null;
  const style = STYLES[status.kind];
  const Icon = style.icon;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center p-4 sm:justify-end sm:p-6">
      <div
        key={status.text}
        role={status.kind === "error" ? "alert" : "status"}
        className="pointer-events-auto flex w-full max-w-sm animate-toast-in items-start gap-3 rounded-xl border border-line-strong bg-raised/95 p-3.5 shadow-[0_16px_48px_-12px_rgb(0_0_0/0.8)] backdrop-blur-xl"
      >
        {status.kind === "info" ? (
          <Spinner size={16} className={`mt-0.5 shrink-0 ${style.iconClass}`} />
        ) : (
          <Icon size={16} className={`mt-0.5 shrink-0 ${style.iconClass}`} />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium text-ink">{style.title}</p>
          <p className="mt-0.5 text-[13px] leading-relaxed break-words text-ink-2">{status.text}</p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Close message"
          className="-m-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-ink-3 transition-colors hover:bg-white/[0.06] hover:text-ink"
        >
          <XIcon size={14} />
        </button>
      </div>
    </div>
  );
}
