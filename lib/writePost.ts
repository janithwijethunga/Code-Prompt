import type OpenAI from "openai";
import {
  AUDIENCES,
  AUDITOR_RULES,
  BRAND_CONFIG,
  MODEL_SETTINGS,
  buildCaptionRules,
  buildImagePromptRules,
  pickPostFormat,
  scenesFor,
  type GenerationOptions,
  type ImageStyleId,
  type PhotoScene,
  type PostFormat,
} from "@/lib/contentRules";
import { groundingPromptBlock, type Grounding } from "@/lib/grounding";
import { callGroqJson } from "@/lib/groq";
import { getRecentPostSnippets } from "@/lib/meta";
import { findBannedPhrases, parseGeneratedPost, type PostFallback } from "@/lib/validate";
import type { GeneratedPost } from "@/lib/types";

// Writing a full post (draft + fact-check pass), used by the "Generate" button.

export function pickDifferentScene(style: ImageStyleId, excludeStyle?: string): PhotoScene {
  const all = scenesFor(style);
  const pool = excludeStyle ? all.filter((s) => s.name !== excludeStyle) : all;
  const list = pool.length > 0 ? pool : all;
  return list[Math.floor(Math.random() * list.length)];
}

/** The scene or color theme, plus the expression only when a person is in the picture. */
export function visualBrief(style: ImageStyleId, format: PostFormat, scene: PhotoScene): string {
  if (style === "card") {
    return `Image style: cheatsheet card (no people)\nAssigned Color Theme: "${scene.name}"\nTheme Direction: ${scene.details}`;
  }
  return `Image style: personal-brand photo\nAssigned Photo Scenario: "${scene.name}"\nScene Direction: ${scene.details}\nAssigned Facial Expression & Pose: ${format.expressionDirection}`;
}

/** Posts with links in the text reach fewer people, so you are warned. */
const hasUrl = (text: string) => /\bhttps?:\/\/|\bwww\.[a-z0-9-]+\./i.test(text);

export const GRAPHIC_TEXT_SCHEMA = `"graphic_text": { "headline": "2 to 5 words", "badge": "2 to 3 words", "lines": ["up to 5 short lines, each under 6 words"] }`;

export const JSON_RULE = `JSON FORMATTING RULE:
Use single quotes (') instead of double quotes (") inside text values, and use \\n for line breaks so the JSON never breaks.`;

export interface WritePostExtras {
  /** The source page's text: the post is written from it and checked against it. */
  grounding?: Grounding;
}

/**
 * Write a full post for `topic`: a draft, then a fact-check and edit pass.
 * With `grounding`, both passes work from the source page's text instead of the AI's memory.
 * Returns null when the AI's draft was incomplete (no caption or no image prompt).
 */
export async function writePost(
  client: OpenAI,
  topic: string,
  options: GenerationOptions,
  excludeStyle?: string,
  { grounding }: WritePostExtras = {}
): Promise<GeneratedPost | null> {
  const sourceBlock = grounding ? groundingPromptBlock(grounding) : "";
  const audience = AUDIENCES[options.audience];
  // The format chosen on the page (or suggested with the topic) wins; otherwise match the topic's words.
  const chosenFormat = pickPostFormat(topic, options.formatId);
  const chosenScene = pickDifferentScene(options.imageStyle, excludeStyle);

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
${historyBlock}${sourceBlock}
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
  if (!draft) return null;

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
${sourceBlock ? `${sourceBlock}\nCheck every claim in the draft against the SOURCE MATERIAL. Fix or remove what it doesn't support.\n` : ""}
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

  return {
    ...finalPost,
    reference_photo: options.imageStyle === "person" ? chosenFormat.referencePhoto : undefined,
    warnings: [...findBannedPhrases(finalPost.post_caption), ...(hasUrl(finalPost.post_caption) ? ["a link in the caption"] : [])],
    sources: grounding?.sources,
  };
}
