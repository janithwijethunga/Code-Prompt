import type { PillarId } from "@/lib/contentRules";
import { guessPillar } from "@/lib/contentPlan";
import { parseFeed } from "@/lib/sourceText";

// Free trend sources (about 30% of posts). No paid APIs and no keys needed:
// Hacker News (Algolia API), GitHub's search API, Product Hunt's feed, DEV, and official changelogs.
// Each item is filtered to the page's niche and scored for freshness, relevance, popularity and shareability.

const FEED_TIMEOUT = 8_000;
const USER_AGENT = "CodeAndPromptBot/1.0 (+content research for a Facebook page)";

export type TrendKind = "official" | "community" | "launch" | "repo";

export interface TrendItem {
  /** Stable id for "don't repeat": the item's URL without tracking bits. */
  id: string;
  source: string;
  kind: TrendKind;
  title: string;
  url: string;
  summary: string;
  publishedAt?: string;
  /** Points, stars or reactions, when the source has them. */
  popularity?: number;
}

export interface ScoredTrend extends TrendItem {
  pillar?: PillarId;
  score: number;
  parts: { freshness: number; relevance: number; popularity: number; shareability: number };
}

/** Official changelogs and blogs. Add more with OFFICIAL_FEEDS="Name|https://feed-url,Name|https://...". */
export const OFFICIAL_FEEDS: Array<{ name: string; url: string }> = [
  { name: "VS Code updates", url: "https://code.visualstudio.com/feed.xml" },
  { name: "GitHub Changelog", url: "https://github.blog/changelog/feed/" },
  { name: "OpenAI News", url: "https://openai.com/news/rss.xml" },
];

export function readOfficialFeeds(env: Record<string, string | undefined> = process.env) {
  const extra = (env.OFFICIAL_FEEDS ?? "")
    .split(",")
    .map((pair) => pair.split("|").map((s) => s.trim()))
    .filter(([name, url]) => name && url?.startsWith("https://"))
    .map(([name, url]) => ({ name: name.slice(0, 40), url }));
  return [...OFFICIAL_FEEDS, ...extra];
}

export const canonicalUrl = (url: string) =>
  url
    .replace(/[?&](utm_[a-z]+|ref|source)=[^&#]*/gi, "")
    .replace(/[?&]$/, "")
    .replace(/#.*$/, "")
    .replace(/\/$/, "");

async function get(url: string, headers: Record<string, string> = {}): Promise<Response> {
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, ...headers },
    cache: "no-store",
    signal: AbortSignal.timeout(FEED_TIMEOUT),
  });
  if (!res.ok) throw new Error(`${res.status} from ${new URL(url).host}`);
  return res;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const s = (v: unknown) => (typeof v === "string" ? v : "");
const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const daysAgo = (d: number) => Math.floor(Date.now() / 1000) - d * 24 * 3600;

interface HnHit {
  objectID?: unknown;
  title?: unknown;
  url?: unknown;
  points?: unknown;
  created_at?: unknown;
  story_text?: unknown;
}

function hnItems(hits: unknown, source: string, kind: TrendKind): TrendItem[] {
  if (!Array.isArray(hits)) return [];
  return (hits as HnHit[]).flatMap((h) => {
    const title = s(h.title).replace(/^(Show|Launch) HN:\s*/i, "").trim();
    const url = s(h.url) || `https://news.ycombinator.com/item?id=${s(h.objectID)}`;
    if (!title || !url.startsWith("https://")) return [];
    return [
      {
        id: canonicalUrl(url),
        source,
        kind,
        title,
        url,
        summary: s(h.story_text).replace(/<[^>]+>/g, " ").slice(0, 400),
        publishedAt: s(h.created_at) || undefined,
        popularity: n(h.points),
      },
    ];
  });
}

/** Popular Hacker News stories from the last 3 days. */
async function hackerNews(): Promise<TrendItem[]> {
  const res = await get(
    `https://hn.algolia.com/api/v1/search?tags=story&numericFilters=created_at_i>${daysAgo(3)},points>120&hitsPerPage=50`
  );
  return hnItems(((await res.json()) as { hits?: unknown }).hits, "Hacker News", "community");
}

/** New tools people launched on Hacker News this week ("Show HN"). */
async function showHackerNews(): Promise<TrendItem[]> {
  const res = await get(
    `https://hn.algolia.com/api/v1/search?tags=show_hn&numericFilters=created_at_i>${daysAgo(7)},points>60&hitsPerPage=30`
  );
  return hnItems(((await res.json()) as { hits?: unknown }).hits, "Show HN", "launch");
}

/** Anthropic has no RSS feed, so find its posts that are popular on Hacker News. */
async function anthropicOnHackerNews(): Promise<TrendItem[]> {
  const res = await get(
    `https://hn.algolia.com/api/v1/search?query=anthropic.com&restrictSearchableAttributes=url&tags=story&numericFilters=created_at_i>${daysAgo(10)},points>40&hitsPerPage=10`
  );
  return hnItems(((await res.json()) as { hits?: unknown }).hits, "Anthropic (via Hacker News)", "official").filter(
    (i) => /^https:\/\/(www\.)?anthropic\.com\//.test(i.url)
  );
}

/**
 * Fast-rising new repositories (GitHub's official search API, free).
 * Without GITHUB_TOKEN it allows 10 searches a minute, which is plenty for once a day.
 */
async function githubRising(): Promise<TrendItem[]> {
  const since = new Date(Date.now() - 10 * 24 * 3600 * 1000).toISOString().slice(0, 10);
  const token = process.env.GITHUB_TOKEN?.trim();
  const res = await get(
    `https://api.github.com/search/repositories?q=${encodeURIComponent(`created:>${since} stars:>80`)}&sort=stars&order=desc&per_page=40`,
    {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    }
  );
  const items = ((await res.json()) as { items?: unknown }).items;
  if (!Array.isArray(items)) return [];
  return items.filter(isRecord).flatMap((r) => {
    const url = s(r.html_url);
    const name = s(r.full_name);
    if (!url.startsWith("https://github.com/") || !name) return [];
    const topics = Array.isArray(r.topics) ? r.topics.filter((t): t is string => typeof t === "string").join(", ") : "";
    return [
      {
        id: canonicalUrl(url),
        source: "GitHub (rising repos)",
        kind: "repo" as const,
        title: `${name}: ${s(r.description)}`.slice(0, 200),
        url,
        summary: [s(r.description), topics && `Topics: ${topics}`, s(r.language) && `Language: ${s(r.language)}`]
          .filter(Boolean)
          .join("\n"),
        publishedAt: s(r.created_at) || undefined,
        popularity: n(r.stargazers_count),
      },
    ];
  });
}

async function productHunt(): Promise<TrendItem[]> {
  const res = await get("https://www.producthunt.com/feed");
  return parseFeed(await res.text(), 40).map((e) => ({
    id: canonicalUrl(e.url),
    source: "Product Hunt",
    kind: "launch" as const,
    title: e.title,
    url: e.url,
    summary: e.summary,
    publishedAt: e.publishedAt,
  }));
}

async function devTo(): Promise<TrendItem[]> {
  const res = await get("https://dev.to/api/articles?top=7&per_page=30");
  const list: unknown = await res.json();
  if (!Array.isArray(list)) return [];
  return list.filter(isRecord).flatMap((a) => {
    const url = s(a.url);
    if (!url.startsWith("https://") || !s(a.title)) return [];
    return [
      {
        id: canonicalUrl(url),
        source: "DEV Community",
        kind: "community" as const,
        title: s(a.title),
        url,
        summary: s(a.description),
        publishedAt: s(a.published_at) || undefined,
        popularity: n(a.positive_reactions_count),
      },
    ];
  });
}

async function officialFeed(feed: { name: string; url: string }): Promise<TrendItem[]> {
  const res = await get(feed.url, { Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml" });
  return parseFeed(await res.text(), 15).map((e) => ({
    id: canonicalUrl(e.url),
    source: feed.name,
    kind: "official" as const,
    title: e.title,
    url: e.url,
    summary: e.summary,
    publishedAt: e.publishedAt,
  }));
}

/** Everything from every source. Each source is optional: one failing doesn't stop the others. */
export async function fetchTrendItems(): Promise<TrendItem[]> {
  const jobs: Array<Promise<TrendItem[]>> = [
    hackerNews(),
    showHackerNews(),
    anthropicOnHackerNews(),
    githubRising(),
    productHunt(),
    devTo(),
    ...readOfficialFeeds().map(officialFeed),
  ];
  const results = await Promise.allSettled(jobs);
  const seen = new Set<string>();
  const items: TrendItem[] = [];
  for (const r of results) {
    if (r.status === "rejected") {
      console.warn("Trend source skipped:", r.reason);
      continue;
    }
    for (const item of r.value) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        items.push(item);
      }
    }
  }
  return items;
}

// ---------------------------------------------------------------------------
// Niche filter and scoring (pure functions, tested in tests/contentEngine.test.ts)
// ---------------------------------------------------------------------------

/** Words that make an item fit the page, with how much each counts. */
const NICHE_TERMS: Array<[RegExp, number]> = [
  [/\b(vs ?code|visual studio code)\b/i, 3],
  [/\b(copilot|claude code|codex|cursor|windsurf|zed)\b/i, 3],
  [/\b(prompts?|prompting|chatgpt|claude|gemini|llms?|gpt-?\d[\w.-]*)\b/i, 2.5],
  [/\b(mcp|ai agents?|coding agents?)\b/i, 2.5],
  [/\b(cli|terminal|shell|bash|zsh|command[- ]line)\b/i, 2],
  [/\b(git|github|gitlab)\b/i, 2],
  [/\b(extensions?|plugins?|devtools|dev tools?|developer tools?|ide|editor)\b/i, 2],
  [/\b(open[- ]source|self-hosted)\b/i, 1],
  [/\b(python|javascript|typescript|rust|golang|sql|regex|docker|linux|react|next\.js|node\.?js|css|html)\b/i, 1.5],
  [/\b(api|sdk|library|framework)\b/i, 1],
  [/\b(developers?|devs|coding|programming|programmers?|code)\b/i, 1],
];

/** Off-topic for a how-to page: business news, drama, politics and the like. */
const OFF_TOPIC =
  /\b(funding|raises \$|series [a-e]\b|acqui(re|res|red|sition)|lawsuit|sues|sued|earnings|stock|shares fell|layoffs?|ipo|valuation|election|politic|arrest|war|crypto|nft|bitcoin|obituary|dies|died)\b/i;

/** Signs the item gives readers something to use, which is what people save and send to friends. */
const PRACTICAL =
  /\b(free|open[- ]source|cheat ?sheet|shortcuts?|tips?|tricks?|how to|guide|tutorial|tools?|cli|extension|template|prompts?|faster|replace|alternative|new feature|now available|released?|launch(es|ed)?|introducing|generally available|ga\b|keyboard|command)\b/gi;

export function relevanceOf(item: Pick<TrendItem, "title" | "summary">): number {
  const text = `${item.title}\n${item.summary}`;
  if (OFF_TOPIC.test(item.title)) return 0;
  const points = NICHE_TERMS.reduce((sum, [re, w]) => sum + (re.test(text) ? w : 0), 0);
  return Math.min(1, points / 6);
}

export function freshnessOf(publishedAt: string | undefined, now = Date.now()): number {
  const t = publishedAt ? Date.parse(publishedAt) : Number.NaN;
  if (!Number.isFinite(t)) return 0.5;
  const hours = Math.max(0, (now - t) / 3_600_000);
  return Math.pow(0.5, hours / 48); // halves every 2 days
}

export function shareabilityOf(item: Pick<TrendItem, "title" | "summary" | "kind">): number {
  const hits = new Set((`${item.title} ${item.summary}`.match(PRACTICAL) ?? []).map((h) => h.toLowerCase())).size;
  return Math.min(1, hits * 0.22 + (item.kind === "official" ? 0.25 : 0) + (item.kind === "repo" ? 0.1 : 0));
}

export interface ScoreOptions {
  now?: number;
  /** Ids (canonical URLs) already used: those are dropped. */
  usedIds?: Set<string>;
  /** Multiplier per pillar from the performance loop (1 = neutral). */
  pillarWeights?: Partial<Record<PillarId, number>>;
  /** Items below this relevance are dropped as off-niche. */
  minRelevance?: number;
}

/** Score, filter and sort items, best first. */
export function scoreTrends(items: TrendItem[], opts: ScoreOptions = {}): ScoredTrend[] {
  const { now = Date.now(), usedIds = new Set(), pillarWeights = {}, minRelevance = 0.34 } = opts;

  // Popularity is compared within each source, since 100 HN points and 100 GitHub stars aren't the same.
  const maxBySource = new Map<string, number>();
  for (const i of items) {
    if (i.popularity !== undefined) maxBySource.set(i.source, Math.max(maxBySource.get(i.source) ?? 0, i.popularity));
  }

  const scored: ScoredTrend[] = [];
  for (const item of items) {
    if (usedIds.has(item.id)) continue;
    const relevance = relevanceOf(item);
    if (relevance < minRelevance) continue;
    const max = maxBySource.get(item.source) ?? 0;
    const popularity =
      item.popularity !== undefined && max > 0
        ? Math.log1p(item.popularity) / Math.log1p(max)
        : item.kind === "official"
          ? 0.6
          : 0.3;
    const freshness = freshnessOf(item.publishedAt, now);
    const shareability = shareabilityOf(item);
    const pillar = guessPillar(`${item.title} ${item.summary}`);
    const weight = pillar ? (pillarWeights[pillar] ?? 1) : 1;
    const score = (0.35 * relevance + 0.25 * freshness + 0.2 * popularity + 0.2 * shareability) * weight;
    scored.push({ ...item, pillar, score: Math.round(score * 1000) / 1000, parts: { freshness, relevance, popularity, shareability } });
  }
  return scored.sort((a, b) => b.score - a.score);
}
