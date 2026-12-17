import { buildUpdateSet, withTransaction } from "@/lib/db";
import { hashPassword, requireAuth } from "@/lib/auth";
import { getClientIp, logAudit } from "@/lib/audit";
import {
  apiSuccess,
  badRequest,
  conflict,
  handleApiError,
  notFound,
  parseJsonBody,
} from "@/lib/errors";
import { normalizeRoleName, PERMISSIONS, ROLES } from "@/lib/rbac";
import {
  parsePositiveInt,
  validateBoolean,
  validateEmail,
  validatePasswordStrength,
  validateString,
} from "@/lib/validation";

export async function PATCH(request, { params }) {
  try {
    const adminUser = await requireAuth(request, {
      roles: [ROLES.OPERATIONS_ADMIN],
      permission: PERMISSIONS.USERS_MANAGE,
    });

    const { id } = await params;
    const userId = parsePositiveInt(id, "id");

    const body = await parseJsonBody(request);
    if (Object.prototype.hasOwnProperty.call(body, "password_hash")) {
      throw badRequest("password_hash cannot be updated directly", null, "VALIDATION_ERROR");
    }

    const updates = [];
    const changedFields = [];
    let nextEmail;
    let nextRoleId;
    let nextIsActive;
    let nextFullName;
    let passwordChanged = false;

    if (body.full_name !== undefined) {
      nextFullName = validateString(body.full_name, "full_name", {
        minLength: 2,
        maxLength: 100,
      });
      updates.push(["full_name", nextFullName]);
      changedFields.push("full_name");
    }

    if (body.email !== undefined) {
      nextEmail = validateEmail(body.email);
      updates.push(["email", nextEmail]);
      changedFields.push("email");
    }

    if (body.role_id !== undefined) {
      nextRoleId = parsePositiveInt(body.role_id, "role_id");
      updates.push(["role_id", nextRoleId]);
      changedFields.push("role_id");
    }

    if (body.is_active !== undefined) {
      nextIsActive = validateBoolean(body.is_active, "is_active");
      updates.push(["is_active", nextIsActive]);
      changedFields.push("is_active");
    }

    if (body.password !== undefined) {
      validatePasswordStrength(body.password);
      const passwordHash = await hashPassword(body.password);
      updates.push(["password_hash", passwordHash]);
      changedFields.push("password");
      passwordChanged = true;
    }

    if (updates.length === 0) {
      throw badRequest(
        "At least one updatable field (full_name, email, role_id, is_active, password) is required",
        null,
        "NO_UPDATES"
      );
    }

    const ipAddress = getClientIp(request);

    const updatedUser = await withTransaction(async (client) => {
      const activeAdminResult = await client.query(
        `SELECT u.id
         FROM users u
         JOIN roles r ON u.role_id = r.id
         WHERE r.role_name = $1
           AND u.is_active = TRUE
         ORDER BY u.id ASC
         FOR UPDATE OF u`,
        [ROLES.OPERATIONS_ADMIN]
      );

      const existingResult = await client.query(
        `SELECT u.id, u.full_name, u.email, u.role_id, r.role_name, u.is_active
         FROM users u
         JOIN roles r ON u.role_id = r.id
         WHERE u.id = $1
         FOR UPDATE OF u`,
        [userId]
      );

      if (existingResult.rows.length === 0) {
        throw notFound("User not found", "USER_NOT_FOUND");
      }

      const targetUser = existingResult.rows[0];
      const currentRoleName = normalizeRoleName(targetUser.role_name);

      if (userId === adminUser.id && nextIsActive === false) {
        throw badRequest(
          "You cannot deactivate your own account",
          null,
          "SELF_DEACTIVATION_NOT_ALLOWED"
        );
      }

      if (
        userId === adminUser.id &&
        nextRoleId !== undefined &&
        nextRoleId !== targetUser.role_id
      ) {
        throw badRequest(
          "You cannot change your own role",
          null,
          "SELF_ROLE_CHANGE_NOT_ALLOWED"
        );
      }

      if (nextEmail !== undefined && nextEmail.toLowerCase() !== targetUser.email.toLowerCase()) {
        const duplicateEmail = await client.query(
          "SELECT id FROM users WHERE LOWER(email) = LOWER($1) AND id <> $2",
          [nextEmail, userId]
        );
        if (duplicateEmail.rows.length > 0) {
          throw conflict("Email already registered", null, "EMAIL_EXISTS");
        }
      }

      let finalRoleName = currentRoleName;
      if (nextRoleId !== undefined) {
        const roleResult = await client.query(
          "SELECT id, role_name FROM roles WHERE id = $1",
          [nextRoleId]
        );
        if (roleResult.rows.length === 0) {
          throw badRequest("Invalid role_id", null, "INVALID_ROLE");
        }
        finalRoleName = normalizeRoleName(roleResult.rows[0].role_name);
      }

      const willDeactivateAdmin =
        currentRoleName === ROLES.OPERATIONS_ADMIN &&
        targetUser.is_active &&
        (nextIsActive === false || finalRoleName !== ROLES.OPERATIONS_ADMIN);

      if (willDeactivateAdmin) {
        const otherAdminCount = activeAdminResult.rows.filter(
          (admin) => admin.id !== userId
        ).length;

        if (otherAdminCount === 0) {
          throw badRequest(
            "Cannot deactivate or demote the last active Operations Admin",
            null,
            "LAST_ADMIN_PROTECTED"
          );
        }
      }

      const { setClause, values, nextIndex } = buildUpdateSet(updates);
      values.push(userId);

      const updateResult = await client.query(
        `UPDATE users
         SET ${setClause}
         WHERE id = $${nextIndex}
         RETURNING id, full_name, email, role_id, is_active, created_at`,
        values
      );

      const user = {
        ...updateResult.rows[0],
        role_name: finalRoleName,
      };

      const previousSnapshot = {};
      const updatedSnapshot = {};
      if (nextFullName !== undefined) {
        previousSnapshot.full_name = targetUser.full_name;
        updatedSnapshot.full_name = user.full_name;
      }
      if (nextEmail !== undefined) {
        previousSnapshot.email = targetUser.email;
        updatedSnapshot.email = user.email;
      }
      if (nextRoleId !== undefined) {
        previousSnapshot.role_id = targetUser.role_id;
        previousSnapshot.role_name = currentRoleName;
        updatedSnapshot.role_id = user.role_id;
        updatedSnapshot.role_name = user.role_name;
      }
      if (nextIsActive !== undefined) {
        previousSnapshot.is_active = targetUser.is_active;
        updatedSnapshot.is_active = user.is_active;
      }

      await logAudit({
        userId: adminUser.id,
        action: "USER_UPDATED",
        entityType: "user",
        entityId: userId,
        details: {
          changed_fields: changedFields,
          password_updated: passwordChanged,
          previous: previousSnapshot,
          updated: updatedSnapshot,
        },
        ipAddress,
        client,
      });

      return user;
    });

    return apiSuccess({
      message: "User updated successfully",
      user: updatedUser,
    });
  } catch (error) {
    return handleApiError(error, "Update user error");
  }
}
