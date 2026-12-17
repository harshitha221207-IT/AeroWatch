import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import pool from "@/lib/db";
import { unauthorized } from "@/lib/errors";
import {
  AUTH_COOKIE_NAME,
  TOKEN_MAX_AGE_SECONDS,
  createToken,
  verifyToken,
} from "@/lib/jwt";
import { normalizeRoleName, requirePermission, requireRoles } from "@/lib/rbac";

export { AUTH_COOKIE_NAME, TOKEN_MAX_AGE_SECONDS, createToken, verifyToken };

export function getCookieOptions(maxAge = TOKEN_MAX_AGE_SECONDS) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge,
  };
}

export async function hashPassword(password) {
  return bcrypt.hash(password, 12);
}

export async function comparePassword(password, hashedPassword) {
  return bcrypt.compare(password, hashedPassword);
}

/**
 * Extract the JWT from the Authorization header or the `aerowatch_token` cookie.
 */
export async function extractToken(request) {
  if (request?.headers) {
    const authHeader = request.headers.get("authorization");
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const bearerToken = authHeader.slice(7).trim();
      if (bearerToken) return bearerToken;
    }
  }

  if (request?.cookies && typeof request.cookies.get === "function") {
    const cookieToken = request.cookies.get(AUTH_COOKIE_NAME)?.value;
    if (cookieToken) return cookieToken;
  }

  try {
    const cookieStore = await cookies();
    return cookieStore.get(AUTH_COOKIE_NAME)?.value || null;
  } catch {
    return null;
  }
}

/**
 * Authenticate the incoming request by verifying the JWT and confirming the
 * user is still active in PostgreSQL with their current role.
 */
export async function authenticateRequest(request) {
  const token = await extractToken(request);
  if (!token) {
    throw unauthorized("Authentication required", "MISSING_TOKEN");
  }

  const decoded = verifyToken(token);
  if (!decoded || !decoded.id) {
    throw unauthorized("Invalid or expired session token", "INVALID_TOKEN");
  }

  const result = await pool.query(
    `SELECT u.id, u.full_name, u.email, u.role_id, r.role_name, u.is_active, u.created_at
     FROM users u
     JOIN roles r ON u.role_id = r.id
     WHERE u.id = $1`,
    [decoded.id]
  );

  if (result.rows.length === 0) {
    throw unauthorized("User account not found", "USER_NOT_FOUND");
  }

  const user = result.rows[0];
  if (!user.is_active) {
    throw unauthorized("Your account is inactive", "ACCOUNT_INACTIVE");
  }

  return {
    id: user.id,
    full_name: user.full_name,
    email: user.email,
    role_id: user.role_id,
    role_name: normalizeRoleName(user.role_name),
    is_active: user.is_active,
    created_at: user.created_at,
  };
}

/**
 * Enforce authentication and optional role/permission authorization for an API route.
 */
export async function requireAuth(request, { roles = null, permission = null } = {}) {
  const user = await authenticateRequest(request);

  if (Array.isArray(roles) && roles.length > 0) {
    requireRoles(user, roles);
  }

  if (permission) {
    requirePermission(user, permission);
  }

  return user;
}
