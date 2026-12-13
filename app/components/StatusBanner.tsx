export type StatusKind = "success" | "error" | "warning" | "info";

export interface StatusMessage {
  kind: StatusKind;
  text: string;
}

const STYLES: Record<StatusKind, { box: string; icon: string }> = {
  success: { box: "bg-emerald-950/95 border-emerald-500/50 text-emerald-100", icon: "✅" },
  error: { box: "bg-red-950/95 border-red-500/50 text-red-100", icon: "❌" },
  warning: { box: "bg-amber-950/95 border-amber-500/50 text-amber-100", icon: "⚠️" },
  info: { box: "bg-slate-800/95 border-slate-600 text-slate-100", icon: "ℹ️" },
};

/** Stays at the top of the screen while you scroll, until you close it or a new message replaces it. */
export function StatusBanner({
  status,
  onDismiss,
}: {
  status: StatusMessage | null;
  onDismiss: () => void;
}) {
  if (!status) return null;
  const style = STYLES[status.kind];

  return (
    <div
      role={status.kind === "error" ? "alert" : "status"}
      className={`sticky top-4 z-30 flex items-start gap-3 p-3.5 rounded-lg border text-sm shadow-lg backdrop-blur ${style.box}`}
    >
      <span aria-hidden="true">{style.icon}</span>
      <p className="flex-1 break-words">{status.text}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Close message"
        className="shrink-0 rounded px-1.5 text-current opacity-70 hover:opacity-100 cursor-pointer"
      >
        ✕
      </button>
    </div>
  );
}
