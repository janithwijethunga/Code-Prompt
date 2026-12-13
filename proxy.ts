import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, getAdminPassword, verifySessionToken } from "@/lib/session";

// Next.js 16 renamed middleware.ts to proxy.ts (and the export to `proxy`).

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Reachable without a session: the login page and the endpoint it posts to. */
const PUBLIC_PATHS = new Set(["/login", "/api/login"]);

// The session cookie is sent automatically, so another website could make a
// signed-in browser POST to /api/publish. Block writes that come from another site.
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

export async function proxy(req: NextRequest) {
  if (!SAFE_METHODS.has(req.method) && isCrossSite(req)) {
    return new NextResponse("Cross-site request blocked.", { status: 403 });
  }

  const { pathname, search } = req.nextUrl;
  const adminPassword = getAdminPassword();

  // Fail closed: a deployed site with no password must not be open to everyone.
  if (!adminPassword) {
    if (process.env.NODE_ENV === "production") {
      return new NextResponse("Set ADMIN_PASSWORD to use this site.", { status: 503 });
    }
    // Local `npm run dev` without a password: no login needed.
    if (pathname === "/login") return NextResponse.redirect(new URL("/", req.url));
    return NextResponse.next();
  }

  const signedIn = await verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value, adminPassword);

  if (PUBLIC_PATHS.has(pathname)) {
    // Already signed in: skip the login form.
    if (signedIn && pathname === "/login") return NextResponse.redirect(new URL("/", req.url));
    return NextResponse.next();
  }

  if (signedIn) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Your session has expired. Sign in again." }, { status: 401 });
  }

  const loginUrl = new URL("/login", req.url);
  if (pathname !== "/") loginUrl.searchParams.set("next", pathname + search);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
