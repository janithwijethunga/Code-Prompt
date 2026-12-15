import {
  findJsonInCloudinary,
  isCloudinaryConfigured,
  readJsonFromCloudinary,
  saveJsonToCloudinary,
} from "@/lib/cloudinary";
import type { PerformanceReport } from "@/lib/performance";

// What the content engine remembers: which topics and trending items were used (so they don't repeat),
// what each generated post was (so its results can be matched to its theme and format), and the latest
// "what's working" report. One small JSON file in Cloudinary, so no database is needed.

const STATE_ID = "code-and-prompt/engine/state.json";
const MAX_USED = 500;
const MAX_POSTS = 200;

export interface UsedEntry {
  /** "bank:<id>" for a topic bank entry, "trend:<url>" for a trending item. */
  key: string;
  /** YYYY-MM-DD in CONTENT_TIMEZONE. */
  day: string;
  title: string;
}

/** A post the site generated, so its Facebook results can be labeled exactly. */
export interface PostLabel {
  /** The caption's first line, used to find the post on Facebook. */
  hook: string;
  pillar?: string;
  format?: string;
  sourceKind?: "evergreen" | "trending";
  day: string;
}

export interface EngineState {
  version: 1;
  used: UsedEntry[];
  posts: PostLabel[];
  performance?: PerformanceReport;
}

const empty = (): EngineState => ({ version: 1, used: [], posts: [] });

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export function parseEngineState(raw: unknown): EngineState {
  if (!isRecord(raw) || !Array.isArray(raw.used)) return empty();
  const used = raw.used.filter(
    (u): u is UsedEntry =>
      isRecord(u) && typeof u.key === "string" && typeof u.day === "string" && typeof u.title === "string"
  );
  const posts = (Array.isArray(raw.posts) ? raw.posts : []).filter(
    (p): p is PostLabel => isRecord(p) && typeof p.hook === "string" && p.hook.length > 0 && typeof p.day === "string"
  );
  const performance =
    isRecord(raw.performance) && typeof raw.performance.updatedAt === "string"
      ? (raw.performance as unknown as PerformanceReport)
      : undefined;
  return { version: 1, used: used.slice(-MAX_USED), posts: posts.slice(-MAX_POSTS), performance };
}

/** Never throws: without Cloudinary, or on any error, the engine starts from an empty memory. */
export async function readEngineState(): Promise<EngineState> {
  if (!isCloudinaryConfigured()) return empty();
  try {
    const file = await findJsonInCloudinary(STATE_ID);
    return file ? parseEngineState(await readJsonFromCloudinary(file)) : empty();
  } catch (err) {
    console.warn("Couldn't read the content engine's memory:", err);
    return empty();
  }
}

export async function saveEngineState(state: EngineState): Promise<void> {
  if (!isCloudinaryConfigured()) return;
  await saveJsonToCloudinary(STATE_ID, {
    ...state,
    used: state.used.slice(-MAX_USED),
    posts: state.posts.slice(-MAX_POSTS),
  });
}

/** Remember a generated post: its topic (for rotation) and its labels (for results). Best effort: never throws. */
export async function rememberPost({ used, label }: { used?: UsedEntry; label?: PostLabel }): Promise<void> {
  if ((!used && !label) || !isCloudinaryConfigured()) return;
  try {
    const state = await readEngineState();
    if (used) state.used.push(used);
    if (label) state.posts = [...state.posts.filter((p) => p.hook !== label.hook), label];
    await saveEngineState(state);
  } catch (err) {
    console.warn("Couldn't save the content engine's memory:", err);
  }
}
