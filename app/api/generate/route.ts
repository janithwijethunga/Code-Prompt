import { NextResponse } from "next/server";
import {
  AUDIENCES,
  AUDITOR_RULES,
  BRAND_CONFIG,
  MODEL_SETTINGS,
  TONES,
  buildCaptionRules,
  buildImagePromptRules,
  pickPostFormat,
  readOptions,
  scenesFor,
  type GenerationOptions,
  type ImageStyleId,
  type PhotoScene,
  type PostFormat,
} from "@/lib/contentRules";
import { callGroqJson, getGroqClient } from "@/lib/groq";
import { getRecentPostSnippets } from "@/lib/meta";
import {
  findBannedPhrases,
  parseGeneratedPost,
  parseGraphicText,
  parseHooks,
  type PostFallback,
} from "@/lib/validate";
import { errorMessage } from "@/lib/errors";
import type { GraphicText } from "@/lib/types";

const DEFAULT_TOPIC = "8 VS Code shortcuts that save an hour a week";
const MAX_TOPIC_LENGTH = 200;
const MAX_CAPTION_LENGTH = 5_000;

type Mode = "full" | "hooks_only" | "image_only";

interface GenerateRequest {
  topic: string;
  mode: Mode;
  excludeStyle?: string;
  currentCaption: string;
  graphicText?: GraphicText;
  options: GenerationOptions;
}

const asString = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function readRequest(body: unknown): GenerateRequest {
  const b = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const mode: Mode = b.mode === "hooks_only" || b.mode === "image_only" ? b.mode : "full";
  const options = readOptions(b.options);
  // Older pages send the format's name as postFormat.
  if (!options.formatId && typeof b.postFormat === "string") {
    options.formatId = readOptions({ formatId: b.postFormat }).formatId;
  }
  return {
    topic: asString(b.topic, MAX_TOPIC_LENGTH) || DEFAULT_TOPIC,
    mode,
    excludeStyle: asString(b.excludeStyle, 200) || undefined,
    currentCaption: asString(b.currentCaption, MAX_CAPTION_LENGTH),
    graphicText: parseGraphicText(b.graphicText),
    options,
  };
}

function pickDifferentScene(style: ImageStyleId, excludeStyle?: string): PhotoScene {
  const all = scenesFor(style);
  const pool = excludeStyle ? all.filter((s) => s.name !== excludeStyle) : all;
  const list = pool.length > 0 ? pool : all;
  return list[Math.floor(Math.random() * list.length)];
}

/** The scene or color theme, plus the expression only when a person is in the picture. */
function visualBrief(style: ImageStyleId, format: PostFormat, scene: PhotoScene): string {
  if (style === "card") {
    return `Image style: cheatsheet card (no people)\nAssigned Color Theme: "${scene.name}"\nTheme Direction: ${scene.details}`;
  }
  return `Image style: personal-brand photo\nAssigned Photo Scenario: "${scene.name}"\nScene Direction: ${scene.details}\nAssigned Facial Expression & Pose: ${format.expressionDirection}`;
}

const GRAPHIC_TEXT_SCHEMA = `"graphic_text": { "headline": "2 to 5 words", "badge": "2 to 3 words", "lines": ["up to 5 short lines, each under 6 words"] }`;

const JSON_RULE = `JSON FORMATTING RULE:
Use single quotes (') instead of double quotes (") inside text values, and use \\n for line breaks so the JSON never breaks.`;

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
    const { topic, currentCaption, options } = input;
    const audience = AUDIENCES[options.audience];
    // The format chosen on the page (or suggested with the topic) wins; otherwise match the topic's words.
    const chosenFormat = pickPostFormat(topic, options.formatId);
    const chosenScene = pickDifferentScene(options.imageStyle, input.excludeStyle);

    // =========================================================
    // FAST MODE 1: 3 ALTERNATIVE HOOKS
    // =========================================================
    if (input.mode === "hooks_only") {
      const recentHooks = await getRecentPostSnippets(10, 1);
      const hookPrompt = `
Page: '${BRAND_CONFIG.pageName}' (${BRAND_CONFIG.promise})
Audience: ${audience.who}
${TONES[options.tone].rules}
Topic: "${topic}"
Current Caption:
${currentCaption}
${recentHooks.length > 0 ? `\nRECENT HOOKS ON THE PAGE (do not sound like these):\n${recentHooks.join("\n")}\n` : ""}
Write 3 alternative first lines for this Facebook post that make the audience stop scrolling and tap 'See more'.
STRICT RULES:
- Each hook is under 110 characters and ends with 1 emoji.
- Each is specific: a number, a tool name, a command or a concrete moment. No greetings, no 'Did you know'.
- The hook must match what the caption actually delivers. Never promise more.
- 3 distinct angles:
  1. Pain: a moment the reader knows too well
  2. Curiosity: a surprising fact or result
  3. Mistake: something they're probably doing wrong
- Use single quotes (') instead of double quotes inside values.

Return ONLY valid JSON:
{
  "hooks": [
    { "angle": "Pain", "text": "..." },
    { "angle": "Curiosity", "text": "..." },
    { "angle": "Mistake", "text": "..." }
  ]
}
`;
      const hooks = parseHooks(
        await callGroqJson(
          client,
          "You are a sharp social media copywriter for a developer education page. Return ONLY strictly valid JSON.",
          hookPrompt,
          MODEL_SETTINGS.hooks
        )
      );
      if (hooks.length === 0) return badGateway("The AI didn't return any hooks. Try again.");
      return NextResponse.json({ hooks });
    }

    // =========================================================
    // FAST MODE 2: NEW IMAGE STYLE & PROMPT, SAME WORDS
    // =========================================================
    if (input.mode === "image_only") {
      const graphicBlock = input.graphicText
        ? `USE EXACTLY THESE WORDS ON THE IMAGE:\n${JSON.stringify(input.graphicText)}`
        : `FORMAT-SPECIFIC IMAGE TEXT GUIDE:\n${chosenFormat.imageHeadlineGuide}`;

      const stylePrompt = `
You are a creative director writing an image-generator prompt for a Facebook graphic for '${BRAND_CONFIG.pageName}'.
Topic: "${topic}"
Post Format: "${chosenFormat.name}"
${visualBrief(options.imageStyle, chosenFormat, chosenScene)}

${buildImagePromptRules(options.imageStyle)}
${graphicBlock}

${JSON_RULE}

Output ONLY valid JSON:
{
  "image_prompt": "Complete image prompt...",
  ${GRAPHIC_TEXT_SCHEMA}
}
`;
      const styleResult = await callGroqJson(
        client,
        "You are a sharp visual creative director. Return ONLY strictly valid JSON.",
        stylePrompt,
        MODEL_SETTINGS.image
      );
      const imagePrompt = (styleResult as { image_prompt?: unknown })?.image_prompt;
      if (typeof imagePrompt !== "string" || !imagePrompt.trim()) {
        return badGateway("The AI didn't return an image prompt. Try again.");
      }

      return NextResponse.json({
        style_theme: chosenScene.name,
        image_style: options.imageStyle,
        image_prompt: imagePrompt.trim(),
        graphic_text:
          input.graphicText ?? parseGraphicText((styleResult as { graphic_text?: unknown })?.graphic_text),
        reference_photo: options.imageStyle === "person" ? chosenFormat.referencePhoto : undefined,
      });
    }

    // =========================================================
    // FULL MODE, PASS 1: WRITER
    // =========================================================
    const recentHistory = await getRecentPostSnippets(15, 2);
    const historyBlock =
      recentHistory.length > 0
        ? `\nRECENT POSTS ON THE PAGE (do not reuse these hooks, examples, tools or angles):\n${recentHistory.map((h, i) => `${i + 1}. ${h}`).join("\n")}\n`
        : "";

    const writerPrompt = `
You are writing a post for the Facebook page '${BRAND_CONFIG.pageName}', which shares ${BRAND_CONFIG.promise}.
Audience: ${audience.who}
Topic: "${topic}"
Post Format: "${chosenFormat.name}" (Goal: ${chosenFormat.goal})
${visualBrief(options.imageStyle, chosenFormat, chosenScene)}
${historyBlock}
${chosenFormat.captionStructure}

${buildCaptionRules(options, chosenFormat)}

GRAPHIC TEXT (the words that go on the image):
${chosenFormat.imageHeadlineGuide}

${buildImagePromptRules(options.imageStyle)}

${JSON_RULE}

Output ONLY valid JSON:
{
  "title": "Short topic title",
  "post_caption": "Full standalone caption with \\n line breaks",
  ${GRAPHIC_TEXT_SCHEMA},
  "image_prompt": "Complete image prompt...",
  "fact_check": ["claims the reader should double-check, e.g. a shortcut or a 'free' claim"]
}
`;

    const fallback: PostFallback = {
      title: topic,
      post_format: chosenFormat.name,
      post_format_id: chosenFormat.id,
      style_theme: chosenScene.name,
      image_style: options.imageStyle,
    };

    const draft = parseGeneratedPost(
      await callGroqJson(
        client,
        "You are a practical developer educator who writes accurate, copy-paste-ready posts. Output strictly valid JSON with properly escaped newlines.",
        writerPrompt,
        MODEL_SETTINGS.writer
      ),
      fallback
    );
    if (!draft) return badGateway("The AI returned an incomplete post. Try again.");

    // =========================================================
    // FULL MODE, PASS 2: FACT-CHECK & EDIT
    // =========================================================
    const auditorPrompt = `
You are a senior developer and editor checking a Facebook post for '${BRAND_CONFIG.pageName}' before it is published.
Audience: ${audience.who}
Post Format: "${chosenFormat.name}"
${visualBrief(options.imageStyle, chosenFormat, chosenScene)}

REQUIRED FORMAT STRUCTURE:
${chosenFormat.captionStructure}

RULES THE POST MUST FOLLOW:
${buildCaptionRules(options, chosenFormat)}
${buildImagePromptRules(options.imageStyle)}

DRAFT JSON:
${JSON.stringify(
  {
    title: draft.title,
    post_caption: draft.post_caption,
    graphic_text: draft.graphic_text,
    image_prompt: draft.image_prompt,
    fact_check: draft.fact_check,
  },
  null,
  2
)}

${AUDITOR_RULES}

${JSON_RULE}

Return ONLY the corrected, strictly valid JSON with the same keys:
{
  "title": "...",
  "post_caption": "...",
  ${GRAPHIC_TEXT_SCHEMA},
  "image_prompt": "...",
  "fact_check": ["..."]
}
`;

    let finalPost = draft;
    try {
      const audited = parseGeneratedPost(
        await callGroqJson(
          client,
          "You are a careful technical editor. Accuracy comes first: you fix or remove anything that isn't real or current. Return ONLY strictly valid JSON.",
          auditorPrompt,
          MODEL_SETTINGS.auditor
        ),
        fallback
      );
      if (audited) {
        finalPost = {
          ...audited,
          graphic_text: audited.graphic_text ?? draft.graphic_text,
          fact_check: audited.fact_check?.length ? audited.fact_check : draft.fact_check,
        };
      }
    } catch (auditErr) {
      console.warn("Auditor pass skipped, returning draft:", auditErr);
    }

    return NextResponse.json({
      ...finalPost,
      reference_photo: options.imageStyle === "person" ? chosenFormat.referencePhoto : undefined,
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
