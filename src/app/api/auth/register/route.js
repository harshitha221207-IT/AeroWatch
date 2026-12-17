import pool from "@/lib/db";
import { hashPassword, requireAuth } from "@/lib/auth";
import { getClientIp, logAudit } from "@/lib/audit";
import {
  apiSuccess,
  badRequest,
  conflict,
  handleApiError,
  parseJsonBody,
} from "@/lib/errors";
import { PERMISSIONS, ROLES } from "@/lib/rbac";
import {
  parsePositiveInt,
  requireFields,
  validateEmail,
  validateBoolean,
  validatePasswordStrength,
  validateString,
} from "@/lib/validation";

export async function POST(request) {
  try {
    const adminUser = await requireAuth(request, {
      roles: [ROLES.OPERATIONS_ADMIN],
      permission: PERMISSIONS.USERS_MANAGE,
    });

    const body = await parseJsonBody(request);
    requireFields(body, ["full_name", "email", "password", "role_id"]);

    const fullName = validateString(body.full_name, "full_name", {
      minLength: 2,
      maxLength: 100,
    });
    const email = validateEmail(body.email);
    validatePasswordStrength(body.password);
    const roleId = parsePositiveInt(body.role_id, "role_id");
    const isActive =
      body.is_active === undefined
        ? true
        : validateBoolean(body.is_active, "is_active");

    const roleResult = await pool.query(
      "SELECT id, role_name FROM roles WHERE id = $1",
      [roleId]
    );

    if (roleResult.rows.length === 0) {
      throw badRequest("Invalid role_id", null, "INVALID_ROLE");
    }

    const existingUser = await pool.query(
      "SELECT id FROM users WHERE LOWER(email) = LOWER($1)",
      [email]
    );

    if (existingUser.rows.length > 0) {
      throw conflict("Email already registered", null, "EMAIL_EXISTS");
    }

    const passwordHash = await hashPassword(body.password);

    const insertResult = await pool.query(
      `INSERT INTO users (full_name, email, password_hash, role_id, is_active)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, full_name, email, role_id, is_active, created_at`,
      [fullName, email, passwordHash, roleId, isActive]
    );

    const createdUser = {
      ...insertResult.rows[0],
      role_name: roleResult.rows[0].role_name,
    };

    await logAudit({
      userId: adminUser.id,
      action: "USER_CREATED",
      entityType: "user",
      entityId: createdUser.id,
      details: {
        created_email: createdUser.email,
        assigned_role: createdUser.role_name,
        is_active: createdUser.is_active,
      },
      ipAddress: getClientIp(request),
    });

    return apiSuccess(
      {
        message: "User registered successfully",
        user: createdUser,
      },
      201
    );
  } catch (error) {
    return handleApiError(error, "Registration error");
  }
}
