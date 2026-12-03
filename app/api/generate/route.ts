import { NextResponse } from "next/server";
import OpenAI from "openai";
import {
  AUDITOR_RULES,
  BRAND_CONFIG,
  GLOBAL_CAPTION_RULES,
  IMAGE_PROMPT_RULES,
  PERSONAL_BRAND_SCENES,
  pickPostFormat,
  pickRandomScene,
} from "@/lib/contentRules";

function extractAndParseJson(raw: string) {
  const cleaned = raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error("Model did not return valid JSON.");
  }
}

async function callGroqJson(
  client: OpenAI,
  systemPrompt: string,
  userPrompt: string,
  temperature: number
) {
  const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt },
  ];

  try {
    const res = await client.chat.completions.create({
      model: BRAND_CONFIG.model,
      temperature,
      max_tokens: 4096,
      messages,
      response_format: { type: "json_object" },
    });
    return extractAndParseJson(res.choices[0].message.content || "{}");
  } catch (err: any) {
    const isJsonValidationError =
      err?.status === 400 || String(err?.message || "").includes("Failed to validate JSON");

    if (!isJsonValidationError) throw err;

    console.warn("Groq strict JSON validation failed; retrying with fallback parser...");
    const fallbackRes = await client.chat.completions.create({
      model: BRAND_CONFIG.model,
      temperature,
      max_tokens: 4096,
      messages: [
        ...messages,
        {
          role: "user",
          content:
            "IMPORTANT: Return ONLY a raw JSON object starting with { and ending with }. Use single quotes (') instead of double quotes inside your text values so the JSON stays 100% valid.",
        },
      ],
    });

    return extractAndParseJson(fallbackRes.choices[0].message.content || "{}");
  }
}

function pickDifferentScene(excludeStyle?: string) {
  const pool = excludeStyle
    ? PERSONAL_BRAND_SCENES.filter((s) => s.name !== excludeStyle)
    : PERSONAL_BRAND_SCENES;

  if (pool.length === 0) return pickRandomScene();
  return pool[Math.floor(Math.random() * pool.length)];
}

// Fetch recently published post hooks from Facebook to prevent conceptual repetition
async function getRecentHistoryAvoidList(): Promise<string[]> {
  const pageId = process.env.FB_PAGE_ID;
  const token = process.env.FB_PAGE_ACCESS_TOKEN;
  if (!pageId || !token) return [];

  try {
    const apiVer = BRAND_CONFIG?.metaApiVersion || "v26.0";
    const res = await fetch(
      `[https://graph.facebook.com/$](https://graph.facebook.com/$){apiVer}/${pageId}/published_posts?fields=message&limit=15&access_token=${token}`,
      { cache: "no-store" }
    );
    const data = await res.json();
    if (!data.data || !Array.isArray(data.data)) return [];

    return data.data
      .map((p: any) => (p.message || "").split("\n")[0].trim())
      .filter((line: string) => line.length > 0);
  } catch {
    return [];
  }
}

export async function POST(req: Request) {
  try {
    const { topic, mode, excludeStyle, currentCaption } = await req.json();

    const apiKey = process.env.GROQ_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: "Missing GROQ_API_KEY in .env.local" },
        { status: 500 }
      );
    }

    const client = new OpenAI({
      apiKey,
      baseURL: "https://api.groq.com/openai/v1"
    });

    const safeTopic = topic || "5 Free AI Tools Every Student Should Use for Exams";
    const chosenFormat = pickPostFormat(safeTopic);
    const chosenScene = pickDifferentScene(excludeStyle);

    // =========================================================
    // FAST MODE 1: GENERATE 3 ALTERNATIVE SCROLL-STOPPING HOOKS
    // =========================================================
    if (mode === "hooks_only") {
      const hookPrompt = `
Topic: "${safeTopic}"
Current Caption:
${currentCaption || ""}

Write 3 alternative Line-1 Facebook hooks designed to make a university student stop scrolling and tap 'See more'.
STRICT RULES:
- Each hook MUST be under 110 characters (fits before Facebook's mobile cutoff).
- Put the student inside a vivid everyday moment (exam night, confusing lecture, wasted hours) + 1 emoji at the end.
- Give 3 distinct angles:
  1. Relatable Pain Scenario
  2. Surprising Curiosity / Pattern Interrupt
  3. Direct Mistake Callout
- Use single quotes (') instead of double quotes inside values.

Return ONLY valid JSON:
{
  "hooks": [
    { "angle": "Pain Scenario", "text": "..." },
    { "angle": "Curiosity", "text": "..." },
    { "angle": "Mistake Callout", "text": "..." }
  ]
}
`;
      const hookResult = await callGroqJson(
        client,
        "You are a viral social media copywriter for student tech education. Return ONLY strictly valid JSON.",
        hookPrompt,
        0.85
      );
      return NextResponse.json({ hooks: hookResult.hooks || [] });
    }

    // =========================================================
    // FAST MODE 2: REGENERATE IMAGE STYLE & PROMPT ONLY
    // =========================================================
    if (mode === "image_only") {
      const stylePrompt = `
You are a creative director designing a personal-brand Facebook graphic prompt for '${BRAND_CONFIG.pageName}'.
Topic: "${safeTopic}"
Assigned Post Format: "${chosenFormat.name}"
Assigned Photo Scenario & Theme: "${chosenScene.name}"
Scene Direction: ${chosenScene.details}
Assigned Facial Expression & Pose: ${chosenFormat.expressionDirection}

${IMAGE_PROMPT_RULES}
FORMAT-SPECIFIC IMAGE HEADLINE GUIDE:
${chosenFormat.imageHeadlineGuide}

JSON FORMATTING RULE:
Use single quotes (') instead of double quotes (") inside the image_prompt value.

Output ONLY valid JSON:
{
  "style_theme": "${chosenScene.name}",
  "image_prompt": "Complete image prompt..."
}
`;

      const styleResult = await callGroqJson(
        client,
        "You are a sharp visual creative director. Return ONLY strictly valid JSON.",
        stylePrompt,
        0.8
      );

      return NextResponse.json({
        style_theme: styleResult.style_theme || chosenScene.name,
        image_prompt: styleResult.image_prompt,
        reference_photo: chosenFormat.referencePhoto,
      });
    }

    // =========================================================
    // FULL MODE — PASS 1: FORMAT-AWARE LEARNING POST WRITER
    // =========================================================
    const recentHistory = await getRecentHistoryAvoidList();
    const historyBlock =
      recentHistory.length > 0
        ? `\nRECENTLY COVERED POST HOOKS (DO NOT USE SIMILAR HOOKS OR REPEAT THESE EXAMPLES):\n${recentHistory.map((h, i) => `${i + 1}. ${h}`).join("\n")}\n`
        : "";

    const writerPrompt = `
You are a practical tech educator and friendly mentor writing for the Facebook page '${BRAND_CONFIG.pageName}'.
Topic: "${safeTopic}"
Assigned Post Format: "${chosenFormat.name}" (Goal: ${chosenFormat.goal})
Assigned Photo Scenario & Theme: "${chosenScene.name}"
Scene Direction: ${chosenScene.details}
Assigned Facial Expression & Pose: ${chosenFormat.expressionDirection}
${historyBlock}
${chosenFormat.captionStructure}

${GLOBAL_CAPTION_RULES}

${IMAGE_PROMPT_RULES}
FORMAT-SPECIFIC IMAGE HEADLINE GUIDE:
${chosenFormat.imageHeadlineGuide}

JSON FORMATTING RULE:
Use single quotes (') instead of double quotes (") inside post_caption and image_prompt values, and use \\n\\n for line breaks so the JSON never breaks.

Output ONLY valid JSON:
{
  "title": "Short Topic Title",
  "post_format": "${chosenFormat.name}",
  "style_theme": "${chosenScene.name}",
  "post_caption": "Full standalone post caption with \\n\\n line breaks",
  "image_prompt": "Complete image prompt..."
}
`;

    const draft = await callGroqJson(
      client,
      "You are a clear, engaging tech educator who teaches students without using confusing code. Output strictly valid JSON with properly escaped newlines.",
      writerPrompt,
      0.75
    );

    // =========================================================
    // FULL MODE — PASS 2: STUDENT CLARITY & EXPRESSION AUDITOR
    // =========================================================
    const auditorPrompt = `
You are an experienced tech educator reviewing a Facebook post draft for '${BRAND_CONFIG.pageName}' before publishing.
Assigned Post Format: "${chosenFormat.name}"
Assigned Photo Scenario & Theme: "${chosenScene.name}"
Assigned Facial Expression & Pose: ${chosenFormat.expressionDirection}

REQUIRED FORMAT STRUCTURE:
${chosenFormat.captionStructure}

DRAFT JSON:
${JSON.stringify(draft, null, 2)}

${AUDITOR_RULES}

JSON FORMATTING RULE:
Use single quotes (') instead of double quotes (") inside post_caption and image_prompt values, and use \\n\\n for line breaks.

Return ONLY the upgraded, strictly valid JSON with the exact same keys:
{
  "title": "...",
  "post_format": "${chosenFormat.name}",
  "style_theme": "${chosenScene.name}",
  "post_caption": "...",
  "image_prompt": "..."
}
`;

    let finalResult = draft;

    try {
      const audited = await callGroqJson(
        client,
        "You are a sharp tech editor who eliminates confusing code and vague fluff so students actually learn something useful. Return ONLY strictly valid JSON.",
        auditorPrompt,
        0.4
      );

      if (audited.post_caption && audited.image_prompt) {
        finalResult = audited;
      }
    } catch (auditErr) {
      console.warn("Auditor pass skipped, returning draft:", auditErr);
    }

    return NextResponse.json({
      ...finalResult,
      post_format: finalResult.post_format || chosenFormat.name,
      style_theme: finalResult.style_theme || chosenScene.name,
      reference_photo: chosenFormat.referencePhoto,
    });
  } catch (error: any) {
    console.error("Generate Error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to generate post" },
      { status: 500 }
    );
  }
}