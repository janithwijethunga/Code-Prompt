import type { AnalyticsData } from "@/lib/types";

export function AnalyticsStats({ analytics }: { analytics: AnalyticsData | null }) {
  if (!analytics?.configured || !analytics.totals) return null;
  return (
    <div className="flex flex-wrap items-center gap-3 bg-[#0F1422] border border-gray-800 px-4 py-2.5 rounded-xl text-xs">
      <span className="text-gray-400">Last {analytics.postCount} Posts:</span>
      <span className="text-cyan-300 font-semibold">👍 {analytics.totals.reactions}</span>
      <span className="text-purple-300 font-semibold">💬 {analytics.totals.comments}</span>
      <span className="text-emerald-300 font-semibold">🔁 {analytics.totals.shares}</span>
    </div>
  );
}

export function TopPostBanner({ analytics }: { analytics: AnalyticsData | null }) {
  const top = analytics?.topPost;
  if (!top || top.score <= 0) return null;
  return (
    <div className="bg-[#0F1422] border border-emerald-500/20 rounded-xl px-4 py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
      <div>
        <span className="text-emerald-400 font-semibold mr-2">🏆 Top Recent Hook:</span>
        <span className="text-gray-200">{top.hook}</span>
      </div>
      <span className="text-gray-400 font-mono shrink-0">
        Score: {top.score} (🔁 {top.shares} · 💬 {top.comments})
      </span>
    </div>
  );
}
