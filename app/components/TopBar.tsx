import { useRouter } from "next/navigation";
import { useState } from "react";
import { AnalyticsStats } from "@/app/components/AnalyticsSummary";
import { LogOutIcon, LogoMark, Spinner } from "@/app/components/icons";
import type { AnalyticsData } from "@/lib/types";

export function TopBar({ analytics, hasUnsavedPost }: { analytics: AnalyticsData | null; hasUnsavedPost: boolean }) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const signOut = async () => {
    if (hasUnsavedPost && !window.confirm("Sign out? The post you're working on hasn't been saved.")) return;
    setSigningOut(true);
    try {
      await fetch("/api/logout", { method: "POST" });
    } finally {
      // Client-side, so the "unsaved post" browser prompt doesn't ask a second time.
      router.replace("/login");
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/75 backdrop-blur-xl supports-[backdrop-filter]:bg-canvas/60">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand text-white shadow-[0_4px_16px_-4px_rgb(192_38_211/0.6)]">
            <LogoMark size={14} strokeWidth={2.25} />
          </div>
          <span className="text-sm font-semibold tracking-tight text-ink">Code &amp; Prompt</span>
          <span className="hidden rounded-md border border-line px-1.5 py-0.5 text-[10px] font-medium tracking-wide text-ink-3 uppercase sm:inline">
            Studio
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          <AnalyticsStats analytics={analytics} />
          <div className="hidden h-5 w-px bg-line sm:block" />
          <button
            type="button"
            onClick={signOut}
            disabled={signingOut}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-ink-2 transition-colors hover:bg-white/[0.05] hover:text-ink disabled:opacity-50"
          >
            {signingOut ? <Spinner size={14} /> : <LogOutIcon size={14} />}
            <span className="hidden sm:inline">Sign out</span>
            <span className="sr-only sm:hidden">Sign out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
