import { BRAND_CONFIG } from "@/lib/contentRules";

const GRAPH_URL = `https://graph.facebook.com/${BRAND_CONFIG.metaApiVersion}`;

export interface PageCredentials {
  pageId: string;
  token: string;
}

export function getPageCredentials(): PageCredentials | null {
  const pageId = process.env.FB_PAGE_ID?.trim();
  const token = process.env.FB_PAGE_ACCESS_TOKEN?.trim();
  return pageId && token ? { pageId, token } : null;
}

export class GraphApiError extends Error {
  constructor(message: string, public code?: number) {
    super(message);
    this.name = "GraphApiError";
  }
}

interface GraphErrorBody {
  error?: { message?: string; code?: number };
}

async function readGraphResponse<T>(res: Response): Promise<T> {
  let data: unknown;
  try {
    data = await res.json();
  } catch {
    throw new GraphApiError(`Meta API returned ${res.status} without JSON`);
  }
  const err = (data as GraphErrorBody | null)?.error;
  if (err || !res.ok) {
    throw new GraphApiError(err?.message || `Meta API request failed (${res.status})`, err?.code);
  }
  return data as T;
}

// The token goes in the Authorization header, never in the URL,
// so it can't leak into server logs, proxies or error messages.

export async function graphGet<T>(
  path: string,
  token: string,
  params: Record<string, string> = {}
): Promise<T> {
  const url = new URL(`${GRAPH_URL}/${path}`);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  return readGraphResponse<T>(res);
}

export async function graphPost<T>(
  path: string,
  token: string,
  body: Record<string, unknown> | FormData
): Promise<T> {
  const isForm = body instanceof FormData;
  const res = await fetch(`${GRAPH_URL}/${path}`, {
    method: "POST",
    headers: isForm
      ? { Authorization: `Bearer ${token}` }
      : { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: isForm ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(60_000),
  });
  return readGraphResponse<T>(res);
}

export interface PublishedPost {
  id: string;
  message?: string;
  created_time?: string;
  shares?: { count?: number };
  reactions?: { summary?: { total_count?: number } };
  comments?: { summary?: { total_count?: number } };
}

export async function getPublishedPosts(fields: string, limit: number): Promise<PublishedPost[]> {
  const creds = getPageCredentials();
  if (!creds) return [];

  const data = await graphGet<{ data?: PublishedPost[] }>(
    `${creds.pageId}/published_posts`,
    creds.token,
    { fields, limit: String(limit) }
  );
  return Array.isArray(data.data) ? data.data : [];
}

/**
 * The first `lines` non-empty lines of recent posts, for "don't repeat this" prompts.
 * Never throws: history is a nice-to-have, so a failure just returns [].
 */
export async function getRecentPostSnippets(limit: number, lines = 1): Promise<string[]> {
  try {
    const posts = await getPublishedPosts("message", limit);
    return posts
      .map((p) =>
        (p.message ?? "")
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean)
          .slice(0, lines)
          .join(" — ")
      )
      .filter((text) => text.length > 5);
  } catch (err) {
    console.warn("Could not fetch Facebook history:", err);
    return [];
  }
}
