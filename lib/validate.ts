import { BANNED_PHRASES } from "@/lib/contentRules";
import type { GeneratedPost, HookOption, TopicItem } from "@/lib/types";

// The model's JSON is untrusted: check its shape before the page uses it.

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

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
      tag: str(item.tag).toUpperCase() || "TOPIC",
      title,
      summary: str(item.summary),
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

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Banned phrases that still appear in the text (whole words, any case). */
export function findBannedPhrases(text: string): string[] {
  const normalized = text.replace(/[‘’]/g, "'");
  return BANNED_PHRASES.filter((phrase) =>
    new RegExp(`\\b${escapeRegex(phrase)}\\b`, "i").test(normalized)
  );
}

/** Returns null when the caption or image prompt is missing. */
export function parseGeneratedPost(
  raw: unknown,
  fallback: { title: string; post_format: string; style_theme: string }
): GeneratedPost | null {
  if (!isRecord(raw)) return null;
  const post_caption = cleanCaption(str(raw.post_caption));
  const image_prompt = str(raw.image_prompt);
  if (!post_caption || !image_prompt) return null;

  return {
    title: str(raw.title) || fallback.title,
    // Always use the format and scene we picked, not whatever the model echoed back,
    // so "Change Style" and the reference photo stay in sync.
    post_format: fallback.post_format,
    style_theme: fallback.style_theme,
    post_caption,
    image_prompt,
  };
}
