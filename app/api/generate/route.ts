import { NextResponse } from "next/server";
import {
  AUDIENCES,
  BRAND_CONFIG,
  MODEL_SETTINGS,
  TONES,
  buildImagePromptRules,
  pickPostFormat,
  readOptions,
  type GenerationOptions,
} from "@/lib/contentRules";
import { callGroqJson, getGroqClient } from "@/lib/groq";
import { getRecentPostSnippets } from "@/lib/meta";
import { parseGraphicText, parseHooks } from "@/lib/validate";
import {
  GRAPHIC_TEXT_SCHEMA,
  JSON_RULE,
  pickDifferentScene,
  visualBrief,
  writePost,
} from "@/lib/writePost";
import { errorMessage } from "@/lib/errors";
import { dayKey, guessPillar, readTimeZone } from "@/lib/contentPlan";
import { usedKeyFor } from "@/lib/contentEngine";
import { rememberPost } from "@/lib/engineState";
import { groundTopic } from "@/lib/grounding";
import { isSafePublicUrl } from "@/lib/sourceText";
import { TOPIC_BANK } from "@/lib/topicBank";
import type { GraphicText, TopicSource } from "@/lib/types";

const DEFAULT_TOPIC = "8 VS Code shortcuts that save an hour a week";
// Reading source pages and trend feeds adds a few seconds to the AI calls.
export const maxDuration = 120;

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
  /** The page the topic came from (a suggested idea): the post is written from its text. */
  source?: TopicSource;
}

const asString = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Only accept a source that looks like one the site suggested: public https pages, at most 3. */
function readSource(raw: unknown): TopicSource | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  const r = raw as Record<string, unknown>;
  const url = asString(r.url, 500);
  if (!isSafePublicUrl(url)) return undefined;
  const extraUrls = Array.isArray(r.extraUrls)
    ? r.extraUrls.map((u) => asString(u, 500)).filter(isSafePublicUrl).slice(0, 2)
    : undefined;
  const bankId = asString(r.bankId, 60);
  return {
    kind: r.kind === "trending" ? "trending" : "evergreen",
    name: asString(r.name, 80) || new URL(url).hostname,
    url,
    extraUrls: extraUrls?.length ? extraUrls : undefined,
    bankId: /^[a-z0-9-]+$/.test(bankId) ? bankId : undefined,
  };
}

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
    source: readSource(b.source),
  };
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
    // FULL MODE: WRITER + FACT-CHECK (see lib/writePost.ts)
    // =========================================================
    // A suggested idea comes with its source page: read it and write from it.
    const grounding = input.source ? await groundTopic(input.source) : undefined;
    const post = await writePost(client, topic, options, input.excludeStyle, { grounding });
    if (!post) return badGateway("The AI returned an incomplete post. Try again.");
    // Remember it: a suggested idea's topic rotates out for a while, and the post's theme and format
    // let its Facebook results teach the engine what works (matched by the first line of the caption).
    const day = dayKey(new Date(), readTimeZone());
    const hook = post.post_caption.split("\n").map((l) => l.trim()).find(Boolean)?.slice(0, 200);
    const bankPillar = TOPIC_BANK.find((t) => t.id === input.source?.bankId)?.pillar;
    await rememberPost({
      used: input.source ? { key: usedKeyFor(input.source), day, title: topic } : undefined,
      label: hook
        ? {
            hook,
            pillar: bankPillar ?? options.pillar ?? guessPillar(`${topic}\n${post.post_caption}`),
            format: post.post_format_id || undefined,
            sourceKind: input.source?.kind,
            day,
          }
        : undefined,
    });
    return NextResponse.json(post);
  } catch (error) {
    console.error("Generate Error:", error);
    return NextResponse.json(
      { error: errorMessage(error, "Failed to generate post") },
      { status: 500 }
    );
  }
}
