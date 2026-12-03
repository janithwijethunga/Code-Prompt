import { NextResponse } from "next/server";
import OpenAI from "openai";
import { BRAND_CONFIG, TOPIC_RULES } from "@/lib/contentRules";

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
      { cache: "no-store" }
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
      { cache: "no-store" }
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

// Fetch past post messages and summarize their core concepts
async function getPastPostSummaries() {
  const pageId = process.env.FB_PAGE_ID;
  const token = process.env.FB_PAGE_ACCESS_TOKEN;

  if (!pageId || !token) return [];

  try {
    const apiVer = BRAND_CONFIG?.metaApiVersion || "v26.0";
    const res = await fetch(
      `https://graph.facebook.com/${apiVer}/${pageId}/published_posts?fields=message&limit=30&access_token=${token}`,
      { cache: "no-store" }
    );
    const data = await res.json();

    if (!data.data || !Array.isArray(data.data)) return [];

    // Capture the hook + first paragraph to understand the actual topic/tool covered
    return data.data
      .map((p: any) => {
        const lines = (p.message || "").split("\n").filter((l: string) => l.trim().length > 0);
        return lines.slice(0, 2).join(" — ");
      })
      .filter((text: string) => text.length > 5);
  } catch (err) {
    console.warn("Could not fetch Facebook history:", err);
    return [];
  }
}

export async function POST(req: Request) {
  try {
    const apiKey = process.env.GROQ_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json({ error: "Missing GROQ_API_KEY in .env.local" }, { status: 500 });
    }

    let previouslyShown: string[] = [];
    try {
      const body = await req.json();
      if (Array.isArray(body?.excludeTopics)) {
        previouslyShown = body.excludeTopics;
      }
    } catch {
      // No body sent
    }

    const [liveTrends, pastPosts] = await Promise.all([
      getStudentTechTrends(),
      getPastPostSummaries(),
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

    const client = new OpenAI({
      apiKey,
      baseURL: "https://api.groq.com/openai/v1",
    });

    const completion = await client.chat.completions.create({
      model: BRAND_CONFIG.model,
      temperature: 0.95, // Higher exploration for fresh topics
      presence_penalty: 0.6, // Penalizes repeating existing subjects/words
      messages: [
        {
          role: "system",
          content: `You are a curriculum director and tech strategist for '${BRAND_CONFIG.pageName}'. Your #1 priority is TOTAL TOPIC DIVERSITY. Every batch of topics must explore fresh subject matter that has NOT been covered recently. Output strictly valid JSON.`,
        },
        {
          role: "user",
          content: `Generate 5 zero-code student learning topics that cover COMPLETELY DIFFERENT concepts, tools, and skills from what we have already posted.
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
        },
      ],
      response_format: { type: "json_object" },
    });

    const data = JSON.parse(completion.choices[0].message.content || '{"topics": []}');
    return NextResponse.json({
      ...data,
      blockedCount: blocklist.length,
    });
  } catch (error: any) {
    console.error("Topics Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to generate topics" },
      { status: 500 }
    );
  }
}