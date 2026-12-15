import { useState } from "react";
import { ChevronDownIcon, RefreshIcon, Spinner, TrendingUpIcon } from "@/app/components/icons";
import { Badge, Button, cx } from "@/app/components/ui";
import { postJson, requestJson } from "@/lib/apiClient";
import { getPostFormat } from "@/lib/contentRules";
import { errorMessage } from "@/lib/errors";
import type { PerformanceReport } from "@/lib/performance";
import type { ScoredTrend } from "@/lib/trendSources";
import type { StatusMessage } from "@/app/components/StatusBanner";

interface DayRow {
  weekday: string;
  theme: string;
  pillar: string;
  formats: string[];
  source: "evergreen" | "trending" | "either";
}

interface EngineInfo {
  timeZone: string;
  today: string;
  trendingShare: number;
  week: DayRow[];
  pillarLabels: Record<string, string>;
  bank: { total: number; perPillar: Record<string, number> };
  usedLast30Days: number;
  memoryOn: boolean;
  performance: PerformanceReport | null;
}

const SOURCE_LABEL = { evergreen: "Evergreen", trending: "Trending", either: "Either" } as const;

function Weights({ title, weights, label }: { title: string; weights: Record<string, number>; label: (k: string) => string }) {
  const rows = Object.entries(weights).sort((a, b) => b[1] - a[1]);
  if (rows.length === 0) return null;
  return (
    <div>
      <p className="mb-1.5 text-xs font-medium text-ink-2">{title}</p>
      <ul className="space-y-1">
        {rows.map(([k, w]) => (
          <li key={k} className="flex items-center gap-2 text-[11px]">
            <span className="w-32 truncate text-ink-3">{label(k)}</span>
            <span className="h-1.5 flex-1 rounded bg-white/[0.06]">
              <span
                className={cx("block h-1.5 rounded", w >= 1 ? "bg-emerald-400" : "bg-amber-400")}
                style={{ width: `${Math.min(100, (w / 1.6) * 100)}%` }}
              />
            </span>
            <span className="w-9 text-right font-mono text-ink-2 tabular-nums">{w.toFixed(2)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** "Content plan & what's working": the week's themes, what the results say, and what's trending now. */
export function EnginePanel({ onStatus }: { onStatus: (status: StatusMessage | null) => void }) {
  const [info, setInfo] = useState<EngineInfo | null>(null);
  const [busy, setBusy] = useState<"load" | "refresh" | "trends" | null>(null);
  const [trends, setTrends] = useState<ScoredTrend[] | null>(null);

  const load = async () => {
    setBusy("load");
    try {
      setInfo(await requestJson<EngineInfo>("/api/engine"));
    } catch (err) {
      onStatus({ kind: "error", text: `Couldn't load the content plan: ${errorMessage(err)}` });
    } finally {
      setBusy(null);
    }
  };

  const refresh = async () => {
    setBusy("refresh");
    try {
      const { performance } = await postJson<{ performance: PerformanceReport }>("/api/engine", { action: "refresh" });
      setInfo((prev) => (prev ? { ...prev, performance } : prev));
      onStatus({ kind: "success", text: `Read the results of ${performance.postCount} posts.` });
    } catch (err) {
      onStatus({ kind: "error", text: `Couldn't read your post results: ${errorMessage(err)}` });
    } finally {
      setBusy(null);
    }
  };

  const showTrends = async () => {
    setBusy("trends");
    try {
      setTrends((await postJson<{ trends: ScoredTrend[] }>("/api/engine", { action: "trends" })).trends);
    } catch (err) {
      onStatus({ kind: "error", text: `Couldn't read the trend sources: ${errorMessage(err)}` });
    } finally {
      setBusy(null);
    }
  };

  const perf = info?.performance;
  const pillarLabel = (k: string) => info?.pillarLabels[k] ?? k;
  const formatLabel = (k: string) => getPostFormat(k)?.name ?? k;

  return (
    <details
      className="group rounded-2xl border border-line bg-surface/60"
      onToggle={(e) => {
        if ((e.target as HTMLDetailsElement).open && !info && !busy) void load();
      }}
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 p-4 sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-cyan-500/12 text-cyan-300 ring-1 ring-cyan-400/25 ring-inset">
          <TrendingUpIcon size={14} />
        </span>
        <span className="flex-1 text-[13px] font-medium text-ink">Content plan &amp; what&apos;s working</span>
        {info && <span className="hidden text-xs text-ink-3 sm:inline">Today: {info.week.find((d) => d.weekday === info.today)?.theme}</span>}
        <ChevronDownIcon size={14} className="text-ink-3 transition-transform group-open:rotate-180" />
      </summary>

      <div className="space-y-6 border-t border-line p-4 sm:p-5">
        {busy === "load" && (
          <p className="flex items-center gap-2 text-xs text-ink-3">
            <Spinner size={12} /> Loading
          </p>
        )}

        {info && (
          <>
            <div>
              <p className="mb-3 text-[13px] leading-relaxed text-ink-3">
                Each day has a theme ({info.timeZone}), and the ideas that fit it come first when you suggest ideas.
                Evergreen ideas come from the topic bank ({info.bank.total} topics, none suggested again for weeks).
                Trending ideas come from what&apos;s new this week.
                {!info.memoryOn && " Cloudinary isn't set up, so the site can't remember which topics you used or learn from results."}
              </p>
              <div className="grid grid-cols-2 gap-2 md:grid-cols-4 lg:grid-cols-7">
                {info.week.map((d) => (
                  <div
                    key={d.weekday}
                    className={cx(
                      "rounded-xl border p-2.5 text-[11px]",
                      d.weekday === info.today ? "border-violet-400/50 bg-violet-500/[0.08]" : "border-line bg-white/[0.015]"
                    )}
                  >
                    <p className="font-mono text-ink-3 uppercase">{d.weekday}</p>
                    <p className="mt-0.5 font-medium text-ink">{d.theme}</p>
                    <p className="text-ink-3">{d.pillar === "best" ? "Best performer" : pillarLabel(d.pillar)}</p>
                    <Badge tone={d.source === "trending" ? "amber" : d.source === "evergreen" ? "emerald" : "neutral"} className="mt-1.5">
                      {SOURCE_LABEL[d.source]}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[13px] font-medium text-ink">What&apos;s working</p>
                <Button size="sm" icon={RefreshIcon} loading={busy === "refresh"} disabled={busy !== null} onClick={refresh}>
                  {busy === "refresh" ? "Reading results" : "Read results now"}
                </Button>
              </div>
              {!perf && (
                <p className="text-xs text-ink-3">
                  No results yet. They&apos;re read from Facebook at most twice a day when you suggest ideas, or press the
                  button.
                </p>
              )}
              {perf && (
                <>
                  <p className="text-xs leading-relaxed text-ink-3">
                    {perf.postCount} posts, scored by shares (x5), comments (x3) and reactions
                    {perf.usesReach ? ", per 100 people reached" : ""}. 1.00 is your average. Ideas lean toward
                    what&apos;s above it, but every topic keeps coming up. Updated {new Date(perf.updatedAt).toLocaleString()}.
                    {perf.note ? ` ${perf.note}` : ""}
                  </p>
                  <div className="grid gap-4 md:grid-cols-3">
                    <Weights title="Topics" weights={perf.pillarWeights as Record<string, number>} label={pillarLabel} />
                    <Weights title="Formats" weights={perf.formatWeights} label={formatLabel} />
                    <Weights
                      title="Sources"
                      weights={perf.sourceWeights}
                      label={(k) => (k === "trending" ? "Trending" : "Evergreen")}
                    />
                  </div>
                  {perf.top.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-xs font-medium text-ink-2">Best recent posts</p>
                      <ol className="list-decimal space-y-0.5 pl-4 text-xs text-ink-3">
                        {perf.top.slice(0, 3).map((p) => (
                          <li key={p.id}>
                            <span className="text-ink-2">{p.hook}</span> ({p.shares} shares, {p.comments} comments)
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                  {perf.hours.length > 0 && (
                    <p className="text-xs text-ink-3">
                      Posting hours so far:{" "}
                      {perf.hours
                        .map((h) => `${String(h.hour).padStart(2, "0")}:00 (${h.posts} posts, ${h.avgScore})`)
                        .join(" · ")}
                    </p>
                  )}
                </>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[13px] font-medium text-ink">Trending right now</p>
                <Button size="sm" icon={TrendingUpIcon} loading={busy === "trends"} disabled={busy !== null} onClick={showTrends}>
                  {busy === "trends" ? "Checking sources" : "Show trending"}
                </Button>
              </div>
              {trends && trends.length === 0 && <p className="text-xs text-ink-3">Nothing on-topic is trending right now.</p>}
              {trends && trends.length > 0 && (
                <ul className="space-y-1.5">
                  {trends.map((t) => (
                    <li key={t.url} className="flex gap-2 text-xs">
                      <span className="w-9 shrink-0 font-mono text-cyan-300 tabular-nums">{t.score.toFixed(2)}</span>
                      <span className="min-w-0">
                        <a href={t.url} target="_blank" rel="noopener noreferrer" className="text-ink hover:underline">
                          {t.title}
                        </a>
                        <span className="text-ink-3">
                          {" "}
                          · {t.source}
                          {t.pillar ? ` · ${pillarLabel(t.pillar)}` : ""}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </div>
    </details>
  );
}
