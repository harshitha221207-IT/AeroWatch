import pool from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { apiSuccess, handleApiError } from "@/lib/errors";
import { PERMISSIONS, ROLES } from "@/lib/rbac";
import { parsePositiveInt } from "@/lib/validation";

export async function GET(request) {
  try {
    await requireAuth(request, {
      roles: [ROLES.OPERATIONS_ADMIN, ROLES.DUTY_MANAGER],
      permission: PERMISSIONS.USERS_LIST_ASSIGNEES,
    });

    const { searchParams } = new URL(request.url);
    const roleIdParam = searchParams.get("role_id");

    const conditions = ["u.is_active = TRUE"];
    const params = [];

    if (roleIdParam !== null && roleIdParam !== "") {
      const roleId = parsePositiveInt(roleIdParam, "role_id");
      params.push(roleId);
      conditions.push(`u.role_id = $${params.length}`);
    }

    const result = await pool.query(
      `SELECT u.id, u.full_name, u.role_id, r.role_name
       FROM users u
       JOIN roles r ON u.role_id = r.id
       WHERE ${conditions.join(" AND ")}
       ORDER BY r.id ASC, u.full_name ASC`,
      params
    );

    return apiSuccess({ assignees: result.rows });
  } catch (error) {
    return handleApiError(error, "List assignees error");
  }
}
