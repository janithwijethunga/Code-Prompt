import { PILLARS, type PillarId } from "@/lib/contentRules";
import { guessFormat, guessPillar, hourIn } from "@/lib/contentPlan";
import { getPageCredentials, getPublishedPosts, type PublishedPost } from "@/lib/meta";
import type { PostLabel } from "@/lib/engineState";

// The learning loop: read how your recent posts did, and lean future posts toward the pillars,
// formats and sources that people share, comment on and react to most.
//
// What Facebook's API gives a Page (Graph API v26): reactions, comments and shares on each post,
// plus post_total_media_view_unique (people reached) and post_clicks when the page token has the
// read_insights permission. Saves are not available for Page posts, so they can't be counted.

export interface PostStats {
  id: string;
  createdTime: string;
  hook: string;
  pillar?: PillarId;
  format?: string;
  sourceKind?: "evergreen" | "trending";
  /** People who saw the post, when insights are allowed. */
  reach?: number;
  reactions: number;
  comments: number;
  shares: number;
  clicks?: number;
  /** Shares count 5x, comments 3x: they're what spreads a post beyond your followers. */
  points: number;
  /** points per 100 people reached when reach is known, otherwise points. */
  score: number;
}

export interface HourStats {
  hour: number;
  posts: number;
  avgScore: number;
}

export interface PerformanceReport {
  updatedAt: string;
  postCount: number;
  /** True when scores are per 100 people reached (fair across days), false when they're raw counts. */
  usesReach: boolean;
  /** 1 = average. Above 1 does better than your average post, below 1 worse. */
  pillarWeights: Partial<Record<PillarId, number>>;
  formatWeights: Record<string, number>;
  sourceWeights: { evergreen: number; trending: number };
  /** Posting hour (your time zone) vs. average score. Few posts per hour means it's only a hint. */
  hours: HourStats[];
  top: PostStats[];
  note?: string;
}

/** Points for one post. */
export const engagementPoints = (p: { reactions: number; comments: number; shares: number; clicks?: number }) =>
  p.reactions + 3 * p.comments + 5 * p.shares + 0.5 * (p.clicks ?? 0);

/**
 * Weight per group, shrunk toward 1 when a group has few posts (`prior` acts like that many average posts),
 * and kept between 0.6 and 1.6 so one lucky post can't take over the plan.
 */
export function groupWeights<T extends string>(
  posts: Array<{ score: number; group?: T }>,
  prior = 3
): Partial<Record<T, number>> {
  const scored = posts.filter((p) => p.group !== undefined);
  if (scored.length === 0) return {};
  const mean = scored.reduce((a, p) => a + p.score, 0) / scored.length;
  if (mean <= 0) return {};
  const groups = new Map<T, { sum: number; n: number }>();
  for (const p of scored) {
    const g = groups.get(p.group as T) ?? { sum: 0, n: 0 };
    g.sum += p.score;
    g.n += 1;
    groups.set(p.group as T, g);
  }
  const out: Partial<Record<T, number>> = {};
  for (const [key, { sum, n }] of groups) {
    const w = (sum + prior * mean) / ((n + prior) * mean);
    out[key] = Math.round(Math.min(1.6, Math.max(0.6, w)) * 100) / 100;
  }
  return out;
}

export type RawPostStats = Omit<PostStats, "points" | "score">;

/** Pure: turn raw numbers into a report. Posts younger than 2 days are shown but don't change weights yet. */
export function buildReport(raw: RawPostStats[], { now = Date.now(), timeZone = "Asia/Colombo" } = {}): PerformanceReport {
  const withReach = raw.filter((p) => (p.reach ?? 0) > 0);
  const usesReach = raw.length > 0 && withReach.length / raw.length >= 0.6;
  const posts: PostStats[] = (usesReach ? withReach : raw).map((p) => {
    const points = engagementPoints(p);
    const score = usesReach ? (points / (p.reach as number)) * 100 : points;
    return { ...p, points, score: Math.round(score * 100) / 100 };
  });

  const settled = posts.filter((p) => now - Date.parse(p.createdTime) > 2 * 24 * 3600 * 1000);

  const sw = groupWeights(settled.map((p) => ({ score: p.score, group: p.sourceKind })));
  const hourMap = new Map<number, { sum: number; n: number }>();
  for (const p of settled) {
    const h = hourIn(new Date(p.createdTime), timeZone);
    const e = hourMap.get(h) ?? { sum: 0, n: 0 };
    e.sum += p.score;
    e.n += 1;
    hourMap.set(h, e);
  }

  return {
    updatedAt: new Date(now).toISOString(),
    postCount: posts.length,
    usesReach,
    pillarWeights: groupWeights(settled.map((p) => ({ score: p.score, group: p.pillar }))),
    formatWeights: groupWeights(settled.map((p) => ({ score: p.score, group: p.format }))) as Record<string, number>,
    sourceWeights: { evergreen: sw.evergreen ?? 1, trending: sw.trending ?? 1 },
    hours: [...hourMap.entries()]
      .map(([hour, { sum, n }]) => ({ hour, posts: n, avgScore: Math.round((sum / n) * 100) / 100 }))
      .sort((a, b) => a.hour - b.hour),
    top: [...posts].sort((a, b) => b.score - a.score).slice(0, 5),
    note:
      settled.length < 8
        ? `Only ${settled.length} posts are old enough to learn from, so the plan stays close to even for now.`
        : undefined,
  };
}

const firstLine = (text: string) => text.split("\n").map((l) => l.trim()).find(Boolean) ?? "";

/** Label a Facebook post with what we know: exact labels for posts the site generated, a good guess for the rest. */
export function labelPost(message: string, labels: PostLabel[]) {
  const hook = firstLine(message);
  const known = hook ? labels.find((l) => firstLine(l.hook) === hook) : undefined;
  return {
    pillar: (known?.pillar && (PILLARS as Record<string, unknown>)[known.pillar] ? (known.pillar as PillarId) : undefined) ?? guessPillar(message),
    format: known?.format || guessFormat(message),
    sourceKind: known?.sourceKind,
  };
}

interface PostWithInsights extends PublishedPost {
  insights?: { data?: Array<{ name?: string; values?: Array<{ value?: unknown }> }> };
}

const BASE_FIELDS = "id,message,created_time,shares,reactions.summary(true).limit(0),comments.summary(true).limit(0)";
/** Tried in order: a metric this token can't read makes the whole request fail, so fall back step by step. */
const INSIGHT_FIELDS = [
  `${BASE_FIELDS},insights.metric(post_total_media_view_unique,post_clicks)`,
  `${BASE_FIELDS},insights.metric(post_total_media_view_unique)`,
  BASE_FIELDS,
];

function metric(p: PostWithInsights, name: string): number | undefined {
  const v = p.insights?.data?.find((d) => d.name === name)?.values?.[0]?.value;
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}

/** Read your last 50 posts from Facebook and build the report. Throws when Facebook can't be read. */
export async function refreshPerformance(labels: PostLabel[], timeZone: string): Promise<PerformanceReport> {
  if (!getPageCredentials()) throw new Error("Missing FB_PAGE_ID or FB_PAGE_ACCESS_TOKEN");

  let posts: PostWithInsights[] = [];
  let lastError: unknown;
  let usedFields = "";
  for (const fields of INSIGHT_FIELDS) {
    try {
      posts = await getPublishedPosts(fields, 50);
      usedFields = fields;
      break;
    } catch (err) {
      lastError = err;
    }
  }
  if (!usedFields) throw lastError instanceof Error ? lastError : new Error("Couldn't read your Facebook posts");

  const raw: RawPostStats[] = posts
    .filter((p) => p.message && p.created_time)
    .map((p) => ({
      id: p.id,
      createdTime: p.created_time as string,
      hook: firstLine(p.message as string).slice(0, 140),
      ...labelPost(p.message as string, labels),
      reach: metric(p, "post_total_media_view_unique"),
      clicks: metric(p, "post_clicks"),
      reactions: p.reactions?.summary?.total_count ?? 0,
      comments: p.comments?.summary?.total_count ?? 0,
      shares: p.shares?.count ?? 0,
    }));

  const report = buildReport(raw, { timeZone });
  if (usedFields === BASE_FIELDS) {
    report.note = [
      report.note,
      "Reach isn't available (the page token needs the read_insights permission), so scores are raw counts.",
    ]
      .filter(Boolean)
      .join(" ");
  }
  return report;
}

/** True when the saved report is older than `hours`. */
export const isStale = (report: PerformanceReport | undefined, hours = 12, now = Date.now()) =>
  !report || now - Date.parse(report.updatedAt) > hours * 3600 * 1000;
