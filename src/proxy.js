import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { AUTH_COOKIE_NAME, verifyToken } from "@/lib/jwt";

const PUBLIC_API_ROUTES = new Set([
  "/api/health",
  "/api/auth/login",
  "/api/auth/logout",
]);

const PROTECTED_PAGE_PREFIXES = [
  "/dashboard",
  "/flights",
  "/gates",
  "/equipment",
  "/incidents",
  "/alerts",
  "/reports",
  "/users",
  "/audit-logs",
];

function getTokenFromProxyRequest(request) {
  const authHeader = request.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  return request.cookies.get(AUTH_COOKIE_NAME)?.value || null;
}

export async function proxy(request) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/api/")) {
    if (PUBLIC_API_ROUTES.has(pathname)) {
      return NextResponse.next();
    }

    const token = getTokenFromProxyRequest(request);
    if (!token) {
      return NextResponse.json(
        {
          success: false,
          message: "Authentication required",
          code: "MISSING_TOKEN",
        },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded || !decoded.id) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid or expired session token",
          code: "INVALID_TOKEN",
        },
        { status: 401 }
      );
    }

    return NextResponse.next();
  }

  const isProtectedPage = PROTECTED_PAGE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (isProtectedPage) {
    const token = getTokenFromProxyRequest(request);
    const decoded = verifyToken(token);
    if (!decoded || !decoded.id) {
      const loginUrl = new URL("/", request.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }

    const activeResult = await pool.query(
      "SELECT is_active FROM users WHERE id = $1",
      [decoded.id]
    );

    if (
      activeResult.rows.length === 0 ||
      !activeResult.rows[0].is_active
    ) {
      const loginUrl = new URL("/", request.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
