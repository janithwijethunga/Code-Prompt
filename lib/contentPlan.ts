import { PILLAR_IDS, POST_FORMAT_IDS, type PillarId } from "@/lib/contentRules";

// The weekly plan: one theme per weekday, so followers learn what to expect.
// Edit WEEK_PLAN below, or set CONTENT_WEEK_PLAN (JSON) to override it without touching code.

export type SourceMode = "evergreen" | "trending" | "either";
export const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export interface DayPlan {
  /** Shown on the site and saved with each post, e.g. "Prompt Monday". */
  theme: string;
  /** A pillar, or "best" to let the performance loop choose the pillar that's working best. */
  pillar: PillarId | "best";
  /** Formats that fit the day. The performance loop leans toward the ones that do best. */
  formats: string[];
  /**
   * evergreen: a topic from the topic bank (lib/topicBank.ts).
   * trending: something new from the free trend sources, falling back to evergreen when nothing fits.
   * either: trending about CONTENT_TRENDING_SHARE of the time (0.3 by default).
   */
  source: SourceMode;
}

/** 2 trending days + Sunday's mix comes to roughly 70% evergreen, 30% trending. */
export const WEEK_PLAN: Record<Weekday, DayPlan> = {
  mon: { theme: "Prompt Monday", pillar: "ai_prompts", formats: ["prompt_pack", "before_after"], source: "evergreen" },
  tue: { theme: "Shortcut Tuesday", pillar: "shortcuts", formats: ["cheatsheet"], source: "evergreen" },
  wed: { theme: "Tool Wednesday", pillar: "dev_tools", formats: ["tool_list", "explain_simply"], source: "trending" },
  thu: { theme: "Cheatsheet Thursday", pillar: "cheatsheets", formats: ["cheatsheet", "explain_simply"], source: "evergreen" },
  fri: { theme: "What's new Friday", pillar: "ai_coding", formats: ["before_after", "tool_list", "explain_simply"], source: "trending" },
  sat: { theme: "Career Saturday", pillar: "career", formats: ["mistake_fix", "explain_simply"], source: "evergreen" },
  sun: { theme: "Best of Sunday", pillar: "best", formats: ["cheatsheet", "prompt_pack", "mistake_fix"], source: "either" },
};

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Check one day from CONTENT_WEEK_PLAN; anything invalid keeps the built-in day. */
function readDay(raw: unknown, fallback: DayPlan): DayPlan {
  if (!isRecord(raw)) return fallback;
  const pillar =
    raw.pillar === "best" || (typeof raw.pillar === "string" && (PILLAR_IDS as string[]).includes(raw.pillar))
      ? (raw.pillar as DayPlan["pillar"])
      : fallback.pillar;
  const formats = Array.isArray(raw.formats)
    ? raw.formats.filter((f): f is string => typeof f === "string" && POST_FORMAT_IDS.includes(f))
    : [];
  const source =
    raw.source === "evergreen" || raw.source === "trending" || raw.source === "either" ? raw.source : fallback.source;
  return {
    theme: typeof raw.theme === "string" && raw.theme.trim() ? raw.theme.trim().slice(0, 40) : fallback.theme,
    pillar,
    formats: formats.length > 0 ? formats : fallback.formats,
    source,
  };
}

/**
 * The week plan, with CONTENT_WEEK_PLAN applied on top. Example value:
 * {"sat":{"theme":"Weekend build","pillar":"dev_tools","formats":["tool_list"],"source":"trending"}}
 */
export function readWeekPlan(env: Record<string, string | undefined> = process.env): Record<Weekday, DayPlan> {
  const raw = env.CONTENT_WEEK_PLAN?.trim();
  if (!raw) return WEEK_PLAN;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    console.warn("CONTENT_WEEK_PLAN is not valid JSON; using the built-in plan.");
    return WEEK_PLAN;
  }
  if (!isRecord(parsed)) return WEEK_PLAN;
  const plan = { ...WEEK_PLAN };
  for (const day of WEEKDAYS) plan[day] = readDay(parsed[day], WEEK_PLAN[day]);
  return plan;
}

/** Share of "either" days that use a trending item (0 to 1). CONTENT_TRENDING_SHARE, default 0.3. */
export function readTrendingShare(env: Record<string, string | undefined> = process.env): number {
  const n = Number.parseFloat(env.CONTENT_TRENDING_SHARE ?? "");
  return Number.isFinite(n) && n >= 0 && n <= 1 ? n : 0.3;
}

/** Days before an evergreen topic may come back. CONTENT_REPEAT_DAYS, default 45. */
export function readRepeatDays(env: Record<string, string | undefined> = process.env): number {
  const n = Number.parseInt(env.CONTENT_REPEAT_DAYS ?? "", 10);
  return Number.isFinite(n) && n >= 7 && n <= 365 ? n : 45;
}

/** Your time zone, for "today" and the weekday theme. CONTENT_TIMEZONE, default Asia/Colombo. */
export function readTimeZone(env: Record<string, string | undefined> = process.env): string {
  const tz = env.CONTENT_TIMEZONE?.trim();
  if (!tz) return "Asia/Colombo";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    console.warn(`CONTENT_TIMEZONE "${tz}" isn't a valid time zone; using Asia/Colombo.`);
    return "Asia/Colombo";
  }
}

/** The date of `date` in `timeZone`, as YYYY-MM-DD. */
export function dayKey(date: Date, timeZone: string): string {
  // en-CA formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/** The weekday of `date` in `timeZone`. */
export function weekdayIn(date: Date, timeZone: string): Weekday {
  const short = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short" }).format(date).toLowerCase();
  return (WEEKDAYS as readonly string[]).includes(short.slice(0, 3)) ? (short.slice(0, 3) as Weekday) : "mon";
}

/** The hour (0 to 23) of `date` in `timeZone`. */
export function hourIn(date: Date, timeZone: string): number {
  const h = Number.parseInt(
    new Intl.DateTimeFormat("en-US", { timeZone, hour: "2-digit", hourCycle: "h23" }).format(date),
    10
  );
  return Number.isFinite(h) ? h % 24 : 0;
}

// ---------------------------------------------------------------------------
// Words that point to a pillar. Used to sort trending items and to label past posts.
// ---------------------------------------------------------------------------

export const PILLAR_KEYWORDS: Record<PillarId, RegExp> = {
  ai_prompts: /\b(prompts?|prompting|chatgpt|claude|gemini|llm|system prompt|few-shot|chain of thought)\b/i,
  dev_tools: /\b(tools?|cli|extensions?|plugins?|apps?|open[- ]source|library|libraries|framework|devtools|terminal app)\b/i,
  shortcuts: /\b(shortcuts?|hotkeys?|keybindings?|keyboard|ctrl\+|cmd\+|alt\+|multi-?cursor)\b/i,
  cheatsheets: /\b(cheat ?sheet|commands?|regex|git|sql|docker|linux|bash|python|css|flexbox|reference)\b/i,
  ai_coding: /\b(copilot|cursor|claude code|codex|agents?|mcp|ai coding|code review|vibe coding|ai-assisted)\b/i,
  career: /\b(career|portfolio|resume|cv|interview|job|hiring|github profile|open source contribution|learning path)\b/i,
};

/** The pillar whose words match `text` most, or undefined when none match. */
export function guessPillar(text: string): PillarId | undefined {
  let best: PillarId | undefined;
  let bestHits = 0;
  for (const id of PILLAR_IDS) {
    const re = new RegExp(PILLAR_KEYWORDS[id].source, "gi");
    const hits = text.match(re)?.length ?? 0;
    if (hits > bestHits) {
      best = id;
      bestHits = hits;
    }
  }
  return best;
}

/**
 * Each post format leaves a recognizable mark in the caption (see captionStructure in contentRules.ts),
 * so past posts can be sorted by format without storing anything.
 */
const FORMAT_MARKERS: Array<[string, RegExp]> = [
  ["before_after", /❌\s*Before:|✅\s*After:|Reusable version:/i],
  ["explain_simply", /Think of it like this:/i],
  ["mistake_fix", /📌\s*Remember:/i],
  ["tool_list", /Use it for:|Best combo:/i],
  ["prompt_pack", /Why they work:|Best for:/i],
  ["cheatsheet", /(^|\n)[^\n]{1,60}\s→\s[^\n]+(\n[^\n]{1,60}\s→\s[^\n]+){2,}/],
];

export function guessFormat(caption: string): string | undefined {
  return FORMAT_MARKERS.find(([, re]) => re.test(caption))?.[0];
}

/** Pick one item with probability proportional to its weight. `rng` returns [0, 1). */
export function weightedPick<T>(items: T[], weight: (item: T) => number, rng: () => number = Math.random): T | undefined {
  const weights = items.map((i) => Math.max(0, weight(i)));
  const total = weights.reduce((a, b) => a + b, 0);
  if (items.length === 0) return undefined;
  if (total <= 0) return items[Math.floor(rng() * items.length)];
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r < 0) return items[i];
  }
  return items[items.length - 1];
}
