import { cookies } from "next/headers";
import pool from "@/lib/db";
import {
  AUTH_COOKIE_NAME,
  comparePassword,
  createToken,
  getCookieOptions,
} from "@/lib/auth";
import { getClientIp, logAudit } from "@/lib/audit";
import { handleApiError, parseJsonBody, unauthorized } from "@/lib/errors";
import { requireFields, validateEmail } from "@/lib/validation";

export async function POST(request) {
  try {
    const body = await parseJsonBody(request);
    requireFields(body, ["email", "password"]);

    const normalizedEmail = validateEmail(body.email);
    const { password } = body;

    if (typeof password !== "string" || password.length === 0) {
      throw unauthorized("Invalid email or password", "INVALID_CREDENTIALS");
    }

    const ipAddress = getClientIp(request);

    const result = await pool.query(
      `SELECT u.id, u.full_name, u.email, u.password_hash,
              u.role_id, r.role_name, u.is_active
       FROM users u
       JOIN roles r ON u.role_id = r.id
       WHERE u.email = $1`,
      [normalizedEmail]
    );

    if (result.rows.length === 0) {
      await logAudit({
        userId: null,
        action: "USER_LOGIN_FAILED",
        entityType: "auth",
        details: { email: normalizedEmail, reason: "user_not_found" },
        ipAddress,
      });
      throw unauthorized("Invalid email or password", "INVALID_CREDENTIALS");
    }

    const user = result.rows[0];

    if (!user.is_active) {
      await logAudit({
        userId: user.id,
        action: "USER_LOGIN_BLOCKED",
        entityType: "user",
        entityId: user.id,
        details: { email: normalizedEmail, reason: "account_inactive" },
        ipAddress,
      });
      throw unauthorized(
        "Invalid email or password",
        "INVALID_CREDENTIALS"
      );
    }

    const validPassword = await comparePassword(password, user.password_hash);

    if (!validPassword) {
      await logAudit({
        userId: user.id,
        action: "USER_LOGIN_FAILED",
        entityType: "user",
        entityId: user.id,
        details: { email: normalizedEmail, reason: "invalid_password" },
        ipAddress,
      });
      throw unauthorized("Invalid email or password", "INVALID_CREDENTIALS");
    }

    const token = createToken(user);

    const cookieStore = await cookies();
    cookieStore.set(AUTH_COOKIE_NAME, token, getCookieOptions());

    await logAudit({
      userId: user.id,
      action: "USER_LOGIN",
      entityType: "user",
      entityId: user.id,
      details: { email: user.email, role: user.role_name },
      ipAddress,
    });

    return Response.json({
      success: true,
      message: "Login successful",
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        role_id: user.role_id,
        role_name: user.role_name,
      },
    });
  } catch (error) {
    return handleApiError(error, "Login error");
  }
}
