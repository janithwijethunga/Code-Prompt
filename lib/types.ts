// Shared between the API routes and the page.

export interface TopicItem {
  id: string;
  tag: string;
  title: string;
  summary: string;
}

export interface HookOption {
  angle: string;
  text: string;
}

export interface GeneratedPost {
  title: string;
  post_format: string;
  style_theme: string;
  reference_photo?: string;
  post_caption: string;
  image_prompt: string;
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
