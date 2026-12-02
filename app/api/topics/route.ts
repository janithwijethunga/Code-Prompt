import { NextResponse } from "next/server";
import OpenAI from "openai";

// 1. Fetch your recent published posts directly from Facebook
async function getPublishedPostHooks(): Promise<string[]> {
  const pageId = process.env.FB_PAGE_ID;
  const token = process.env.FB_PAGE_ACCESS_TOKEN;

  if (!pageId || !token) return [];

  try {
    const res = await fetch(
      `https://graph.facebook.com/v27.0/${pageId}/published_posts?fields=message&limit=50&access_token=${token}`,
      { cache: "no-store" }
    );
    const data = await res.json();

    if (!data.data || !Array.isArray(data.data)) return [];

    // Keep only the first line (the hook) of each post to save tokens
    return data.data
      .map((post: any) => (post.message || "").split("\n")[0].trim())
      .filter((line: string) => line.length > 0);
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

    // Optional: also accept topics currently shown on screen so clicking "Generate 5 Topics" twice gives fresh ideas
    let previouslyShown: string[] = [];
    try {
      const body = await req.json();
      if (Array.isArray(body?.excludeTopics)) {
        previouslyShown = body.excludeTopics;
      }
    } catch {
      // No JSON body sent — totally fine
    }

    const publishedHooks = await getPublishedPostHooks();
    const blocklist = [...publishedHooks, ...previouslyShown];

    const avoidSection =
      blocklist.length > 0
        ? `\nDO NOT REPEAT OR REPHRASE ANY OF THESE ALREADY COVERED TOPICS:\n${blocklist
            .map((item, i) => `${i + 1}. ${item}`)
            .join("\n")}\n`
        : "";

    const client = new OpenAI({
      apiKey,
      baseURL: "https://api.groq.com/openai/v1",
    });

    const completion = await client.chat.completions.create({
      model: "openai/gpt-oss-120b",
      temperature: 0.9, // Higher variety so it stops defaulting to the same 5 ideas
      messages: [
        {
          role: "system",
          content:
            "You are a tech content strategist who explains coding and AI simply. Always suggest fresh, non-repetitive topics. Output strictly valid JSON.",
        },
        {
          role: "user",
          content: `Generate 5 simple, relatable, high-engagement Facebook post topics for developers, students, and AI builders.

Niche: AI prompts, ChatGPT/Claude coding tricks, Python/Next.js tips, VS Code/Cursor shortcuts, Git habits, and everyday free developer tools.
${avoidSection}
STRICT RULES:
- Every single topic MUST be completely different from the blocklist above (different tool, different problem, different angle).
- Mix across 5 different sub-categories (e.g., 1 AI Prompt tip, 1 Python/JS tip, 1 VS Code/Cursor trick, 1 Git/Terminal habit, 1 Free Dev Tool).
- Keep topics SIMPLE and practical (NO complex enterprise jargon).

Return ONLY valid JSON matching this schema:
{
  "topics": [
    {
      "id": "1",
      "tag": "VS CODE",
      "title": "Short punchy topic title",
      "summary": "1-sentence explanation of why developers care about this."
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
      checkedHistoryCount: publishedHooks.length,
    });
  } catch (error: any) {
    console.error("Topics Error:", error);
    return NextResponse.json({ error: error.message || "Failed to generate topics" }, { status: 500 });
  }
}