import { NextResponse } from "next/server";
import { BRAND_CONFIG, TOPIC_RULES } from "@/lib/contentRules";
import { callGroqJson, getGroqClient } from "@/lib/groq";
import { getRecentPostSnippets } from "@/lib/meta";
import { parseTopics } from "@/lib/validate";
import { errorMessage } from "@/lib/errors";

const MAX_EXCLUDED = 50;
const MAX_EXCLUDED_LENGTH = 200;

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

async function getStudentTechTrends(): Promise<string[]> {
  const trends: string[] = [];

  try {
    const rssRes = await fetch(
      "https://news.google.com/rss/search?q=AI+tools+students+OR+learning+OR+study+when:7d&hl=en-US&gl=US&ceid=US:en",
      { cache: "no-store", signal: AbortSignal.timeout(5_000) }
    );
    if (rssRes.ok) {
      const xml = await rssRes.text();
      for (const t of extractRssTitles(xml, 10)) {
        trends.push(`[News] ${t}`);
      }
    }
  } catch (err) {
    console.warn("Google News RSS skipped:", err);
  }

  try {
    const devRes = await fetch(
      "https://dev.to/api/articles?tag=beginners&top=7&per_page=8",
      { cache: "no-store", signal: AbortSignal.timeout(5_000) }
    );
    if (devRes.ok) {
      const articles = await devRes.json();
      for (const a of articles) {
        if (a?.title) trends.push(`[Dev] ${a.title}`);
      }
    }
  } catch (err) {
    console.warn("Dev.to fetch skipped:", err);
  }

  return trends;
}

async function readExcludedTopics(req: Request): Promise<string[]> {
  try {
    const body: unknown = await req.json();
    const list = (body as { excludeTopics?: unknown })?.excludeTopics;
    if (!Array.isArray(list)) return [];
    return list
      .filter((t): t is string => typeof t === "string" && t.trim().length > 0)
      .slice(0, MAX_EXCLUDED)
      .map((t) => t.trim().slice(0, MAX_EXCLUDED_LENGTH));
  } catch {
    return []; // no body sent
  }
}

export async function POST(req: Request) {
  try {
    const client = getGroqClient();
    const previouslyShown = await readExcludedTopics(req);

    const [liveTrends, pastPosts] = await Promise.all([
      getStudentTechTrends(),
      getRecentPostSnippets(30, 2),
    ]);

    const blocklist = [...pastPosts, ...previouslyShown];

    const trendsBlock =
      liveTrends.length > 0
        ? `\nLIVE HEADLINES INSPIRATION:\n${liveTrends.join("\n")}\n`
        : "";

    const avoidBlock =
      blocklist.length > 0
        ? `\nALREADY PUBLISHED OR RECENTLY SHOWN (DO NOT COVER THESE SUBJECTS, CONCEPTS, OR TOOLS AGAIN):\n${blocklist
            .map((item, i) => `${i + 1}. ${item}`)
            .join("\n")}\n`
        : "";

    const raw = await callGroqJson(
      client,
      `You are a curriculum director and tech strategist for '${BRAND_CONFIG.pageName}'. Your #1 priority is TOTAL TOPIC DIVERSITY. Every batch of topics must explore fresh subject matter that has NOT been covered recently. Output strictly valid JSON.`,
      `Generate 5 zero-code student learning topics that cover COMPLETELY DIFFERENT concepts, tools, and skills from what we have already posted.
${trendsBlock}${avoidBlock}
${TOPIC_RULES}

STRICT DIVERSITY RULE:
- Check the ALREADY PUBLISHED list above. If a topic on that list is about "AI notes", DO NOT suggest another AI note-taking topic. If one is about "APIs", DO NOT suggest APIs again.
- Brainstorm across different student disciplines:
  * Hardware/Networking basics (e.g. How DNS works, Wi-Fi 7 vs 6, Cookies vs Cache)
  * Career/Portfolio habits (e.g. GitHub profile README, tech resume red flags, cold outreach for internships)
  * Free AI research & presentation tools (e.g. Gamma, Consensus, Perplexity, NotebookLM, Claude artifacts)
  * Study psychology (e.g. Feynman technique with AI, active recall quizzes, spaced repetition)
  * Cybersecurity & privacy basics (e.g. Password managers, 2FA, Phishing detection, VPNs)

Return ONLY valid JSON matching this schema:
{
  "topics": [
    {
      "id": "1",
      "tag": "CAREER SKILLS",
      "title": "Short punchy topic title",
      "summary": "1-sentence explanation of the specific concept taught."
    }
  ]
}`,
      { temperature: 0.95, presencePenalty: 0.6 } // more exploration for fresh topics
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
