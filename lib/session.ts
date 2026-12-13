// Signed session cookie for the login page. Shared by proxy.ts and the login/logout routes.
//
// The token is "<expiresAtMs>.<nonce>.<signature>", signed with HMAC-SHA256. The key comes from
// SESSION_SECRET when set, otherwise from ADMIN_PASSWORD, so changing the password signs everyone out.

export const SESSION_COOKIE = "cp_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 14; // 14 days

const encoder = new TextEncoder();

function toBase64Url(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let bin = "";
  for (const b of arr) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Compare without exiting early, so response time doesn't reveal how much matched. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** The admin password, or null when none is configured. */
export function getAdminPassword(): string | null {
  return process.env.ADMIN_PASSWORD?.trim() || null;
}

function signingSecret(adminPassword: string): string {
  return process.env.SESSION_SECRET?.trim() || `codeprompt-session:${adminPassword}`;
}

async function sign(data: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return toBase64Url(await crypto.subtle.sign("HMAC", key, encoder.encode(data)));
}

export async function createSessionToken(adminPassword: string, now = Date.now()): Promise<string> {
  const expires = now + SESSION_MAX_AGE_SECONDS * 1000;
  const nonce = toBase64Url(crypto.getRandomValues(new Uint8Array(12)));
  const payload = `${expires}.${nonce}`;
  return `${payload}.${await sign(payload, signingSecret(adminPassword))}`;
}

export async function verifySessionToken(
  token: string | undefined,
  adminPassword: string,
  now = Date.now()
): Promise<boolean> {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;

  const [expires, nonce, signature] = parts;
  const expiresAt = Number(expires);
  if (!Number.isFinite(expiresAt) || expiresAt <= now) return false;

  const expected = await sign(`${expires}.${nonce}`, signingSecret(adminPassword));
  return safeEqual(signature, expected);
}

/** Only allow same-site relative paths as the post-login destination. */
export function safeNextPath(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return "/";
  }
  if (next.startsWith("/login") || next.startsWith("/api/")) return "/";
  return next;
}
