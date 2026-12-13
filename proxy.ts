import { NextResponse, type NextRequest } from "next/server";

// Next.js 16 renamed middleware.ts to proxy.ts (and the export to `proxy`).

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// Compare without exiting early, so response time doesn't reveal how much of the password matched.
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// Browsers resend Basic Auth automatically, so another website could make a
// logged-in browser POST to /api/publish. Block writes that come from another site.
function isCrossSite(req: NextRequest): boolean {
  if (req.headers.get("sec-fetch-site") === "cross-site") return true;

  const origin = req.headers.get("origin");
  if (!origin) return false;

  const host = (req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "")
    .split(",")[0]
    .trim();
  try {
    return new URL(origin).host !== host;
  } catch {
    return true;
  }
}

function unauthorized() {
  return new NextResponse("Authentication required.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Code & Prompt Studio"' },
  });
}

export function proxy(req: NextRequest) {
  if (!SAFE_METHODS.has(req.method) && isCrossSite(req)) {
    return new NextResponse("Cross-site request blocked.", { status: 403 });
  }

  const adminPassword = process.env.ADMIN_PASSWORD?.trim();

  // Fail closed: a deployed site with no password must not be open to everyone.
  if (!adminPassword) {
    if (process.env.NODE_ENV === "production") {
      return new NextResponse("Set ADMIN_PASSWORD to use this site.", { status: 503 });
    }
    return NextResponse.next(); // local `npm run dev` only
  }

  const authHeader = req.headers.get("authorization");
  if (!authHeader?.startsWith("Basic ")) return unauthorized();

  try {
    const decoded = atob(authHeader.slice(6));
    const separatorIndex = decoded.indexOf(":");
    const password = separatorIndex !== -1 ? decoded.slice(separatorIndex + 1) : "";
    if (safeEqual(password, adminPassword)) return NextResponse.next();
  } catch {
    // Invalid base64, fall through to 401
  }

  return unauthorized();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
