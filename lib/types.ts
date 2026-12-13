// Shared between the API routes and the page.

export interface TopicItem {
  id: string;
  tag: string;
  title: string;
  summary: string;
  /** Suggested post format id (see POST_FORMATS), when the AI gave a valid one. */
  format?: string;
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
