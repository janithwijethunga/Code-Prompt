import { NextResponse } from "next/server";
import {
  BRAND_CONFIG,
  MODEL_SETTINGS,
  PILLARS,
  POST_FORMAT_IDS,
  buildTopicRules,
  readOptions,
  type GenerationOptions,
} from "@/lib/contentRules";
import { callGroqJson, getGroqClient } from "@/lib/groq";
import { getRecentPostSnippets } from "@/lib/meta";
import { parseTopics } from "@/lib/validate";
import { errorMessage } from "@/lib/errors";

const MAX_EXCLUDED = 50;
const MAX_EXCLUDED_LENGTH = 200;
const FEED_TIMEOUT = 5_000;

function extractRssTitles(xml: string, limit: number): string[] {
  const titles: string[] = [];
  const itemRegex = /<item>[\s\S]*?<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>[\s\S]*?<\/item>/gi;
  let match: RegExpExecArray | null;

  while ((match = itemRegex.exec(xml)) !== null && titles.length < limit) {
    const clean = match[1]
      .replace(/&amp;/g, "&")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\s+-\s+[^-]+$/, "")
      .trim();
    if (clean.length > 10) titles.push(clean);
  }
  return titles;
}

// Where to look for ideas, per audience. The headlines are only inspiration for the model.
const NEWS_QUERY: Record<GenerationOptions["audience"], string> = {
  devs: '("VS Code" OR "GitHub Copilot" OR "Claude Code" OR Cursor OR "developer tools" OR "ChatGPT prompts") when:7d',
  students: '("AI tools" students OR "study with AI" OR "ChatGPT prompts") when:7d',
};
const DEVTO_TAGS: Record<GenerationOptions["audience"], string[]> = {
  devs: ["productivity", "ai", "vscode"],
  students: ["beginners", "ai"],
};

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(FEED_TIMEOUT) });
  if (!res.ok) throw new Error(`${res.status} from ${new URL(url).host}`);
  return res.json();
}

async function googleNews(audience: GenerationOptions["audience"]): Promise<string[]> {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(NEWS_QUERY[audience])}&hl=en-US&gl=US&ceid=US:en`;
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(FEED_TIMEOUT) });
  if (!res.ok) return [];
  return extractRssTitles(await res.text(), 8).map((t) => `[News] ${t}`);
}

async function devTo(tag: string): Promise<string[]> {
  const articles = await fetchJson(`https://dev.to/api/articles?tag=${encodeURIComponent(tag)}&top=7&per_page=6`);
  if (!Array.isArray(articles)) return [];
  return articles
    .map((a) => (a as { title?: unknown })?.title)
    .filter((t): t is string => typeof t === "string" && t.length > 0)
    .map((t) => `[Dev.to #${tag}] ${t}`);
}

/** Popular "Show HN" launches from the last week: a good source of new dev tools. */
async function showHackerNews(): Promise<string[]> {
  const weekAgo = Math.floor(Date.now() / 1000) - 7 * 24 * 3600;
  const data = await fetchJson(
    `https://hn.algolia.com/api/v1/search?tags=show_hn&numericFilters=created_at_i>${weekAgo},points>80&hitsPerPage=8`
  );
  const hits = (data as { hits?: unknown })?.hits;
  if (!Array.isArray(hits)) return [];
  return hits
    .map((h) => (h as { title?: unknown })?.title)
    .filter((t): t is string => typeof t === "string" && t.length > 0)
    .map((t) => `[New tool] ${t.replace(/^Show HN:\s*/i, "")}`);
}

async function getTrendIdeas(audience: GenerationOptions["audience"]): Promise<string[]> {
  const sources = [
    googleNews(audience),
    ...DEVTO_TAGS[audience].map(devTo),
    ...(audience === "devs" ? [showHackerNews()] : []),
  ];
  // Each source is optional: one failing doesn't stop the others.
  const results = await Promise.allSettled(sources);
  const seen = new Set<string>();
  const ideas: string[] = [];
  for (const r of results) {
    if (r.status === "rejected") {
      console.warn("Trend source skipped:", r.reason);
      continue;
    }
    for (const idea of r.value) {
      const key = idea.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        ideas.push(idea);
      }
    }
  }
  return ideas.slice(0, 25);
}

interface TopicsRequest {
  excludeTopics: string[];
  options: GenerationOptions;
}

async function readRequest(req: Request): Promise<TopicsRequest> {
  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    // no body sent: use defaults
  }
  const b = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const list = Array.isArray(b.excludeTopics) ? b.excludeTopics : [];
  return {
    excludeTopics: list
      .filter((t): t is string => typeof t === "string" && t.trim().length > 0)
      .slice(-MAX_EXCLUDED)
      .map((t) => t.trim().slice(0, MAX_EXCLUDED_LENGTH)),
    options: readOptions(b.options),
  };
}

export async function POST(req: Request) {
  try {
    const client = getGroqClient();
    const { excludeTopics, options } = await readRequest(req);

    const [trendIdeas, pastPosts] = await Promise.all([
      getTrendIdeas(options.audience),
      getRecentPostSnippets(30, 2),
    ]);

    const blocklist = [...pastPosts, ...excludeTopics];

    const trendsBlock =
      trendIdeas.length > 0
        ? `\nTHIS WEEK'S HEADLINES (inspiration only, most should be ignored):\n${trendIdeas.join("\n")}\n`
        : "";

    const avoidBlock =
      blocklist.length > 0
        ? `\nALREADY POSTED OR RECENTLY SHOWN (do not repeat these subjects, tools or angles):\n${blocklist
            .map((item, i) => `${i + 1}. ${item}`)
            .join("\n")}\n`
        : "";

    const raw = await callGroqJson(
      client,
      `You are the content strategist for the Facebook page '${BRAND_CONFIG.pageName}', which posts ${BRAND_CONFIG.promise}. You pick practical, specific, save-worthy post ideas that fit the page and never repeat recent posts. Output strictly valid JSON.`,
      `Suggest 5 post topics.
${buildTopicRules(options)}${trendsBlock}${avoidBlock}
Return ONLY valid JSON matching this schema:
{
  "topics": [
    {
      "pillar": "one of: ${Object.keys(PILLARS).join(", ")}",
      "format": "one of: ${POST_FORMAT_IDS.join(", ")}",
      "title": "The post's promise, under 70 characters",
      "summary": "1 sentence: exactly what the reader gets (which prompts, commands, tools or steps)."
    }
  ]
}`,
      MODEL_SETTINGS.topics
    );

    const topics = parseTopics(raw);
    if (topics.length === 0) {
      return NextResponse.json(
        { error: "The AI didn't return any usable topics. Try again." },
        { status: 502 }
      );
    }

    return NextResponse.json({ topics, blockedCount: blocklist.length });
  } catch (error) {
    console.error("Topics Error:", error);
    return NextResponse.json(
      { error: errorMessage(error, "Failed to generate topics") },
      { status: 500 }
    );
  }
}
