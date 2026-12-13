import { NextResponse } from "next/server";
import {
  AUDITOR_RULES,
  BRAND_CONFIG,
  GLOBAL_CAPTION_RULES,
  IMAGE_PROMPT_RULES,
  PERSONAL_BRAND_SCENES,
  getPostFormatByName,
  pickPostFormat,
  pickRandomScene,
} from "@/lib/contentRules";
import { callGroqJson, getGroqClient } from "@/lib/groq";
import { getRecentPostSnippets } from "@/lib/meta";
import { findBannedPhrases, parseGeneratedPost, parseHooks } from "@/lib/validate";
import { errorMessage } from "@/lib/errors";

const DEFAULT_TOPIC = "5 Free AI Tools Every Student Should Use for Exams";
const MAX_TOPIC_LENGTH = 200;
const MAX_CAPTION_LENGTH = 5_000;

type Mode = "full" | "hooks_only" | "image_only";

interface GenerateRequest {
  topic: string;
  mode: Mode;
  excludeStyle?: string;
  postFormat?: string;
  currentCaption: string;
}

const asString = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function readRequest(body: unknown): GenerateRequest {
  const b = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const mode: Mode = b.mode === "hooks_only" || b.mode === "image_only" ? b.mode : "full";
  return {
    topic: asString(b.topic, MAX_TOPIC_LENGTH) || DEFAULT_TOPIC,
    mode,
    excludeStyle: asString(b.excludeStyle, 200) || undefined,
    postFormat: asString(b.postFormat, 200) || undefined,
    currentCaption: asString(b.currentCaption, MAX_CAPTION_LENGTH),
  };
}

function pickDifferentScene(excludeStyle?: string) {
  const pool = excludeStyle
    ? PERSONAL_BRAND_SCENES.filter((s) => s.name !== excludeStyle)
    : PERSONAL_BRAND_SCENES;

  if (pool.length === 0) return pickRandomScene();
  return pool[Math.floor(Math.random() * pool.length)];
}

const badGateway = (error: string) => NextResponse.json({ error }, { status: 502 });

export async function POST(req: Request) {
  let input: GenerateRequest;
  try {
    input = readRequest(await req.json());
  } catch {
    return NextResponse.json({ error: "Request body must be JSON." }, { status: 400 });
  }

  try {
    const client = getGroqClient();
    const safeTopic = input.topic;
    const currentCaption = input.currentCaption;
    // Keep the format the post already has (sent back by the page), so a style change
    // can't switch to a different format and reference photo.
    const chosenFormat = getPostFormatByName(input.postFormat) ?? pickPostFormat(safeTopic);
    const chosenScene = pickDifferentScene(input.excludeStyle);

    // =========================================================
    // FAST MODE 1: GENERATE 3 ALTERNATIVE SCROLL-STOPPING HOOKS
    // =========================================================
    if (input.mode === "hooks_only") {
      const hookPrompt = `
Topic: "${safeTopic}"
Current Caption:
${currentCaption}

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
      const hooks = parseHooks(
        await callGroqJson(
          client,
          "You are a viral social media copywriter for student tech education. Return ONLY strictly valid JSON.",
          hookPrompt,
          { temperature: 0.85 }
        )
      );
      if (hooks.length === 0) return badGateway("The AI didn't return any hooks. Try again.");
      return NextResponse.json({ hooks });
    }

    // =========================================================
    // FAST MODE 2: REGENERATE IMAGE STYLE & PROMPT ONLY
    // =========================================================
    if (input.mode === "image_only") {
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
        { temperature: 0.8 }
      );
      const imagePrompt = (styleResult as { image_prompt?: unknown })?.image_prompt;
      if (typeof imagePrompt !== "string" || !imagePrompt.trim()) {
        return badGateway("The AI didn't return an image prompt. Try again.");
      }

      return NextResponse.json({
        style_theme: chosenScene.name,
        image_prompt: imagePrompt.trim(),
        reference_photo: chosenFormat.referencePhoto,
      });
    }

    // =========================================================
    // FULL MODE — PASS 1: FORMAT-AWARE LEARNING POST WRITER
    // =========================================================
    const recentHistory = await getRecentPostSnippets(15, 1);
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

    const fallback = {
      title: safeTopic,
      post_format: chosenFormat.name,
      style_theme: chosenScene.name,
    };

    const draft = parseGeneratedPost(
      await callGroqJson(
        client,
        "You are a clear, engaging tech educator who teaches students without using confusing code. Output strictly valid JSON with properly escaped newlines.",
        writerPrompt,
        { temperature: 0.75 }
      ),
      fallback
    );
    if (!draft) return badGateway("The AI returned an incomplete post. Try again.");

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

    let finalPost = draft;
    try {
      const audited = parseGeneratedPost(
        await callGroqJson(
          client,
          "You are a sharp tech editor who eliminates confusing code and vague fluff so students actually learn something useful. Return ONLY strictly valid JSON.",
          auditorPrompt,
          { temperature: 0.4 }
        ),
        fallback
      );
      if (audited) finalPost = audited;
    } catch (auditErr) {
      console.warn("Auditor pass skipped, returning draft:", auditErr);
    }

    return NextResponse.json({
      ...finalPost,
      reference_photo: chosenFormat.referencePhoto,
      warnings: findBannedPhrases(finalPost.post_caption),
    });
  } catch (error) {
    console.error("Generate Error:", error);
    return NextResponse.json(
      { error: errorMessage(error, "Failed to generate post") },
      { status: 500 }
    );
  }
}
