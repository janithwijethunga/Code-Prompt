import { MessageIcon, RepeatIcon, ThumbsUpIcon, TrendingUpIcon } from "@/app/components/icons";
import type { AnalyticsData } from "@/lib/types";

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

/** Engagement totals for recent posts, shown in the top bar. */
export function AnalyticsStats({ analytics }: { analytics: AnalyticsData | null }) {
  if (!analytics?.configured || !analytics.totals) return null;
  const { reactions, comments, shares } = analytics.totals;

  const stats = [
    { label: "reactions", value: reactions, Icon: ThumbsUpIcon, color: "text-sky-400" },
    { label: "comments", value: comments, Icon: MessageIcon, color: "text-violet-400" },
    { label: "shares", value: shares, Icon: RepeatIcon, color: "text-emerald-400" },
  ];

  return (
    <div
      className="flex items-center gap-3 text-xs"
      title={`Totals for your last ${analytics.postCount} posts`}
    >
      <span className="hidden text-ink-3 md:inline">Last {analytics.postCount} posts</span>
      <dl className="flex items-center gap-3">
        {stats.map(({ label, value, Icon, color }) => (
          <div key={label} className="flex items-center gap-1.5">
            <dt>
              <Icon size={13} className={color} />
              <span className="sr-only">{label}</span>
            </dt>
            <dd className="font-medium text-ink tabular-nums">{compact.format(value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function TopPostBanner({ analytics }: { analytics: AnalyticsData | null }) {
  const top = analytics?.topPost;
  if (!top || top.score <= 0) return null;
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-line bg-surface px-4 py-3.5 sm:px-5">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-emerald-400/[0.10] via-cyan-400/[0.04] to-transparent"
      />
      <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-400/10 text-emerald-300 ring-1 ring-emerald-400/20 ring-inset">
            <TrendingUpIcon size={14} />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-medium tracking-wide text-ink-3 uppercase">Your best recent hook</p>
            <p className="mt-0.5 text-sm text-ink">&ldquo;{top.hook}&rdquo;</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3 pl-10 text-xs text-ink-2 sm:pl-0">
          <span className="flex items-center gap-1.5 tabular-nums">
            <RepeatIcon size={13} className="text-emerald-400" /> {top.shares}
          </span>
          <span className="flex items-center gap-1.5 tabular-nums">
            <MessageIcon size={13} className="text-violet-400" /> {top.comments}
          </span>
          <span className="rounded-md bg-emerald-500/12 px-1.5 py-0.5 font-mono text-[11px] text-emerald-300 ring-1 ring-emerald-400/25 ring-inset">
            score {top.score}
          </span>
        </div>
      </div>
    </div>
  );
}
