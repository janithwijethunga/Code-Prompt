// Shared between the API routes and the page.

export interface TopicItem {
  id: string;
  tag: string;
  title: string;
  summary: string;
  /** Suggested post format id (see POST_FORMATS), when the AI gave a valid one. */
  format?: string;
  /** Where the idea comes from. The post is written from this page's text, so its claims can be checked. */
  source?: TopicSource;
  /** Set when the idea fits today's weekday theme, e.g. "Tool Wednesday". */
  theme?: string;
}

/** A real page a post is based on: an evergreen doc from the topic bank, or a trending item. */
export interface TopicSource {
  kind: "evergreen" | "trending";
  /** Short name for people, e.g. "VS Code docs" or "GitHub Trending". */
  name: string;
  url: string;
  /** Extra pages that ground the same post (e.g. one README per tool in a tool list). */
  extraUrls?: string[];
  /** Topic bank id, for rotation. */
  bankId?: string;
  /** Trend score from 0 to 1, for display. */
  score?: number;
}

/** A source the post was written from, shown to you next to the fact-check list. */
export interface PostSource {
  name: string;
  url: string;
  /** False when the page couldn't be read, so the post was written without it. Check it more carefully. */
  grounded: boolean;
}

/** The exact words to put on the graphic, so you can also lay them out yourself in Canva or Figma. */
export interface GraphicText {
  headline: string;
  badge: string;
  lines: string[];
}

export interface HookOption {
  angle: string;
  text: string;
}

export interface GeneratedPost {
  title: string;
  post_format: string;
  /** Format id, sent back on "Change Style" so the format stays the same. */
  post_format_id: string;
  style_theme: string;
  image_style: "person" | "card";
  reference_photo?: string;
  post_caption: string;
  image_prompt: string;
  graphic_text?: GraphicText;
  /** Claims in the post worth checking before you publish (shortcuts, commands, "free" claims). */
  fact_check?: string[];
  /** Banned phrases the model used anyway. Shown in the UI so you can edit them out. */
  warnings?: string[];
  /** The pages the post was written from. Never put in the caption: posts with links reach fewer people. */
  sources?: PostSource[];
}

export interface AnalyticsData {
  configured: boolean;
  error?: string;
  postCount?: number;
  totals?: { reactions: number; comments: number; shares: number };
  topPost?: {
    hook: string;
    score: number;
    shares: number;
    comments: number;
  } | null;
}

export interface SelectedImage {
  file: File;
  /** Object URL for the on-page preview. Revoke it when the image is removed. */
  previewUrl: string;
}
