import { BANNED_PHRASES, PILLARS, getPostFormat } from "@/lib/contentRules";
import type { GeneratedPost, GraphicText, HookOption, TopicItem } from "@/lib/types";

// The model's JSON is untrusted: check its shape before the page uses it.

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

const pillarTag = (v: unknown): string | undefined =>
  typeof v === "string" && Object.prototype.hasOwnProperty.call(PILLARS, v)
    ? PILLARS[v as keyof typeof PILLARS].tag
    : undefined;

export function parseTopics(raw: unknown, max = 5): TopicItem[] {
  const list = isRecord(raw) && Array.isArray(raw.topics) ? raw.topics : [];
  const seen = new Set<string>();
  const topics: TopicItem[] = [];

  for (const item of list) {
    if (!isRecord(item)) continue;
    const title = str(item.title);
    const key = title.toLowerCase();
    if (!title || seen.has(key)) continue;
    seen.add(key);

    topics.push({
      id: String(topics.length + 1), // our own ids, so React keys are always unique
      // Show the pillar's label as the tag when the model named a pillar we have.
      tag: pillarTag(item.pillar) ?? (str(item.tag).toUpperCase() || "TOPIC"),
      title,
      summary: str(item.summary),
      format: getPostFormat(str(item.format))?.id, // ignore formats we don't have
    });
    if (topics.length === max) break;
  }
  return topics;
}

export function parseHooks(raw: unknown, max = 3): HookOption[] {
  const list = isRecord(raw) && Array.isArray(raw.hooks) ? raw.hooks : [];
  return list
    .filter(isRecord)
    .map((h) => ({ angle: str(h.angle) || "Hook", text: str(h.text) }))
    .filter((h) => h.text.length > 0)
    .slice(0, max);
}

/** Remove markdown the model sneaks in, and fix double-escaped line breaks. */
export function cleanCaption(text: string): string {
  return text
    .replace(/\\n/g, "\n")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/```/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const HASHTAG = /#[A-Za-z0-9_]+/g;

/**
 * Keep at most `max` hashtags (the first ones win, duplicates dropped), all on the caption's last line.
 * Facebook gains little from long hashtag blocks, and they make posts look spammy.
 */
export function limitHashtags(caption: string, max = 5): string {
  const tags = caption.match(HASHTAG) ?? [];
  if (tags.length === 0) return caption;

  const seen = new Set<string>();
  const keep: string[] = [];
  for (const tag of tags) {
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    if (keep.length < max) keep.push(tag);
  }

  // Only touch lines that are nothing but hashtags; tags inside sentences stay where they are.
  const lines = caption.split("\n");
  const isTagLine = (line: string) => line.trim() !== "" && line.replace(HASHTAG, "").trim() === "";
  const body = lines.filter((line) => !isTagLine(line));
  const inlineTags = new Set(
    body.flatMap((line) => line.match(HASHTAG) ?? []).map((t) => t.toLowerCase())
  );
  const lastLine = keep.filter((t) => !inlineTags.has(t.toLowerCase()));

  const text = body.join("\n").replace(/\s+$/, "");
  return lastLine.length > 0 ? `${text}\n\n${lastLine.join(" ")}` : text;
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Banned phrases that still appear in the text (whole words, any case). */
export function findBannedPhrases(text: string): string[] {
  const normalized = text.replace(/[‘’]/g, "'");
  return BANNED_PHRASES.filter((phrase) =>
    new RegExp(`\\b${escapeRegex(phrase)}\\b`, "i").test(normalized)
  );
}

const strList = (v: unknown, max: number): string[] =>
  Array.isArray(v) ? v.map(str).filter(Boolean).slice(0, max) : [];

/** The words for the graphic, or undefined when the model gave no headline. */
export function parseGraphicText(raw: unknown): GraphicText | undefined {
  if (!isRecord(raw)) return undefined;
  const headline = str(raw.headline);
  if (!headline) return undefined;
  return { headline, badge: str(raw.badge), lines: strList(raw.lines, 5) };
}

export interface PostFallback {
  title: string;
  post_format: string;
  post_format_id: string;
  style_theme: string;
  image_style: "person" | "card";
}

/** Returns null when the caption or image prompt is missing. */
export function parseGeneratedPost(raw: unknown, fallback: PostFallback): GeneratedPost | null {
  if (!isRecord(raw)) return null;
  const post_caption = limitHashtags(cleanCaption(str(raw.post_caption)));
  const image_prompt = str(raw.image_prompt);
  if (!post_caption || !image_prompt) return null;

  return {
    title: str(raw.title) || fallback.title,
    // Always use the format and scene we picked, not whatever the model echoed back,
    // so "Change Style" and the reference photo stay in sync.
    post_format: fallback.post_format,
    post_format_id: fallback.post_format_id,
    style_theme: fallback.style_theme,
    image_style: fallback.image_style,
    post_caption,
    image_prompt,
    graphic_text: parseGraphicText(raw.graphic_text),
    fact_check: strList(raw.fact_check, 10),
  };
}
