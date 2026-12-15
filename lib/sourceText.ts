// Small, dependency-free helpers to read feeds and web pages as plain text.
// Everything read here is untrusted text from the internet: it's only ever used as reference material.

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  rsquo: "'",
  lsquo: "'",
  rdquo: '"',
  ldquo: '"',
  rarr: "→",
  larr: "←",
  times: "×",
  copy: "©",
  reg: "®",
  trade: "™",
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code[0] === "#") {
      const n = code[1].toLowerCase() === "x" ? Number.parseInt(code.slice(2), 16) : Number.parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : whole;
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? whole;
  });
}

const stripCdata = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");

/** The main readable text of an HTML page: no scripts, menus or footers; lists and code keep their lines. */
export function htmlToText(html: string): string {
  let body = html;
  // Prefer the page's main content when it's marked up.
  const main = body.match(/<main[\s>][\s\S]*?<\/main>/i)?.[0] ?? body.match(/<article[\s>][\s\S]*?<\/article>/i)?.[0];
  if (main && main.length > 500) body = main;

  return decodeEntities(
    body
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(script|style|noscript|svg|nav|footer|header|aside|form|iframe|template)[\s>][\s\S]*?<\/\1>/gi, " ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<li(?=[\s>])/gi, "\n- <li")
      .replace(/<\/(p|div|li|h[1-6]|tr|pre|table|section|blockquote|dd|dt)>/gi, "\n")
      .replace(/<(h[1-6])(?=[\s>])/gi, "\n\n<$1")
      .replace(/<\/(td|th)>/gi, " | ")
      .replace(/<kbd[^>]*>/gi, "")
      .replace(/<[^>]+>/g, "")
  )
    .replace(/[ \t\f\v ]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export interface FeedEntry {
  title: string;
  url: string;
  summary: string;
  publishedAt?: string;
}

function tag(block: string, name: string): string | undefined {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  return m ? stripCdata(m[1]).trim() : undefined;
}

/** Entries from an RSS 2.0 (<item>) or Atom (<entry>) feed, newest first as the feed gives them. */
export function parseFeed(xml: string, limit = 20): FeedEntry[] {
  const blocks = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) ?? [];
  const entries: FeedEntry[] = [];
  for (const block of blocks) {
    const title = decodeEntities(htmlToText(decodeEntities(tag(block, "title") ?? ""))).trim();
    // RSS: <link>url</link>. Atom: <link rel="alternate" href="url"/>.
    const atomLink =
      block.match(/<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["']/i)?.[1] ??
      block.match(/<link[^>]*href=["']([^"']+)["']/i)?.[1];
    const url = decodeEntities((tag(block, "link") || atomLink || tag(block, "guid") || "").trim());
    const rawSummary = tag(block, "description") ?? tag(block, "summary") ?? tag(block, "content") ?? "";
    const summary = htmlToText(decodeEntities(rawSummary)).slice(0, 600);
    const publishedAt = tag(block, "pubDate") ?? tag(block, "published") ?? tag(block, "updated") ?? tag(block, "dc:date");
    if (title && /^https:\/\//i.test(url)) entries.push({ title, url, summary, publishedAt });
    if (entries.length >= limit) break;
  }
  return entries;
}

/**
 * Only fetch public https pages: no IP addresses, no local or internal names.
 * Sources come from feeds and the topic bank, but a feed could point anywhere.
 */
export function isSafePublicUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
  const host = url.hostname.toLowerCase();
  if (!host.includes(".") || host.endsWith(".")) return false;
  if (/^[\d.]+$/.test(host) || host.includes(":") || host.startsWith("[")) return false; // IPv4 / IPv6 literals
  if (/(^|\.)(localhost|local|internal|intranet|lan|home|corp|localdomain)$/.test(host)) return false;
  return true;
}

/** "owner/repo" when `url` is a GitHub repository's main page, so its README can be read instead. */
export function githubRepoFromUrl(url: string): string | undefined {
  const m = url.match(/^https:\/\/github\.com\/([A-Za-z0-9-]{1,39})\/([A-Za-z0-9._-]{1,100})\/?(?:#.*)?$/);
  if (!m || m[2].endsWith(".git")) return undefined;
  return `${m[1]}/${m[2]}`;
}
