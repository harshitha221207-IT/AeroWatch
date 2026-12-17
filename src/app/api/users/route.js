import pool, { withTransaction } from "@/lib/db";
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
  validateBoolean,
  validateEmail,
  validatePasswordStrength,
  validateString,
} from "@/lib/validation";

export async function GET(request) {
  try {
    await requireAuth(request, {
      roles: [ROLES.OPERATIONS_ADMIN],
      permission: PERMISSIONS.USERS_VIEW,
    });

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || "";
    const roleIdParam = searchParams.get("role_id");
    const isActiveParam = searchParams.get("is_active");

    const conditions = [];
    const params = [];

    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(u.full_name ILIKE $${params.length} OR u.email ILIKE $${params.length})`);
    }

    if (roleIdParam !== null && roleIdParam !== "") {
      const roleId = parsePositiveInt(roleIdParam, "role_id");
      params.push(roleId);
      conditions.push(`u.role_id = $${params.length}`);
    }

    if (isActiveParam !== null && isActiveParam !== "") {
      if (isActiveParam !== "true" && isActiveParam !== "false") {
        throw badRequest("is_active must be 'true' or 'false'", null, "VALIDATION_ERROR");
      }
      params.push(isActiveParam === "true");
      conditions.push(`u.is_active = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const result = await pool.query(
      `SELECT u.id, u.full_name, u.email, u.role_id, r.role_name, u.is_active, u.created_at
       FROM users u
       JOIN roles r ON u.role_id = r.id
       ${whereClause}
       ORDER BY u.id ASC`,
      params
    );

    return apiSuccess({ users: result.rows });
  } catch (error) {
    return handleApiError(error, "List users error");
  }
}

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
      body.is_active === undefined ? true : validateBoolean(body.is_active, "is_active");

    const ipAddress = getClientIp(request);

    const createdUser = await withTransaction(async (client) => {
      const roleResult = await client.query(
        "SELECT id, role_name FROM roles WHERE id = $1",
        [roleId]
      );
      if (roleResult.rows.length === 0) {
        throw badRequest("Invalid role_id", null, "INVALID_ROLE");
      }

      const existingUser = await client.query(
        "SELECT id FROM users WHERE LOWER(email) = LOWER($1)",
        [email]
      );
      if (existingUser.rows.length > 0) {
        throw conflict("Email already registered", null, "EMAIL_EXISTS");
      }

      const passwordHash = await hashPassword(body.password);

      const insertResult = await client.query(
        `INSERT INTO users (full_name, email, password_hash, role_id, is_active)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, full_name, email, role_id, is_active, created_at`,
        [fullName, email, passwordHash, roleId, isActive]
      );

      const user = {
        ...insertResult.rows[0],
        role_name: roleResult.rows[0].role_name,
      };

      await logAudit({
        userId: adminUser.id,
        action: "USER_CREATED",
        entityType: "user",
        entityId: user.id,
        details: {
          created_email: user.email,
          assigned_role: user.role_name,
          is_active: user.is_active,
        },
        ipAddress,
        client,
      });

      return user;
    });

    return apiSuccess(
      {
        message: "User created successfully",
        user: createdUser,
      },
      201
    );
  } catch (error) {
    return handleApiError(error, "Create user error");
  }
}
