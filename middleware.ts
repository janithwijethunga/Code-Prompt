import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(req: NextRequest) {
  const adminPassword = process.env.ADMIN_PASSWORD?.trim();

  // If no password set in .env.local, allow pass-through
  if (!adminPassword) {
    return NextResponse.next();
  }

  const authHeader = req.headers.get("authorization");
  if (authHeader?.startsWith("Basic ")) {
    const base64Credentials = authHeader.slice(6);
    try {
      const decoded = atob(base64Credentials);
      const separatorIndex = decoded.indexOf(":");
      const password = separatorIndex !== -1 ? decoded.slice(separatorIndex + 1) : "";

      if (password === adminPassword) {
        return NextResponse.next();
      }
    } catch {
      // Invalid base64, proceed to 401
    }
  }

  return new NextResponse("Authentication required.", {
    status: 401,
    headers: {
      "WWW-Authenticate": 'Basic realm="Code & Prompt Studio"',
    },
  });
}

// Next.js also accepts default export
export default middleware;

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};