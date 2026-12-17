
import pool from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import {
  apiSuccess,
  badRequest,
  handleApiError,
} from "@/lib/errors";
import { PERMISSIONS } from "@/lib/rbac";
import { parsePositiveInt } from "@/lib/validation";

export async function GET(request) {
  try {
    await requireAuth(request, {
      permission: PERMISSIONS.AUDIT_LOGS_VIEW,
    });

    const { searchParams } = new URL(request.url);

    const userId = searchParams.get("user_id");
    const action = searchParams.get("action");
    const entityType = searchParams.get("entity_type");
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    const conditions = [];
    const values = [];

    if (userId) {
      values.push(parsePositiveInt(userId, "User ID"));
      conditions.push(`al.user_id = $${values.length}`);
    }

    if (action) {
      values.push(action.trim());
      conditions.push(`al.action ILIKE $${values.length}`);
    }

    if (entityType) {
      values.push(entityType.trim());
      conditions.push(`al.entity_type ILIKE $${values.length}`);
    }

    if (from) {
      if (Number.isNaN(Date.parse(from))) {
        throw badRequest("Invalid from date");
      }

      values.push(from);
      conditions.push(`al.created_at >= $${values.length}::timestamp`);
    }

    if (to) {
      if (Number.isNaN(Date.parse(to))) {
        throw badRequest("Invalid to date");
      }

      values.push(to);
      conditions.push(`al.created_at <= $${values.length}::timestamp`);
    }

    if (from && to && new Date(from) > new Date(to)) {
      throw badRequest("'from' date cannot be after 'to' date");
    }

    const requestedLimit = Number(searchParams.get("limit"));
    const limit = Number.isInteger(requestedLimit)
      ? Math.min(Math.max(requestedLimit, 1), 100)
      : 50;

    const requestedOffset = Number(searchParams.get("offset"));
    const offset = Number.isInteger(requestedOffset)
      ? Math.max(requestedOffset, 0)
      : 0;

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const countResult = await pool.query(
      `SELECT COUNT(*)::int AS total
       FROM audit_logs al
       ${whereClause}`,
      values
    );

    const queryValues = [...values, limit, offset];

    const result = await pool.query(
      `SELECT
         al.id,
         al.user_id,
         u.full_name AS user_name,
         u.email AS user_email,
         al.action,
         al.entity_type,
         al.entity_id,
         al.details,
         al.ip_address,
         al.created_at
       FROM audit_logs al
       LEFT JOIN users u ON al.user_id = u.id
       ${whereClause}
       ORDER BY al.created_at DESC NULLS LAST, al.id DESC
       LIMIT $${values.length + 1}
       OFFSET $${values.length + 2}`,
      queryValues
    );

    return apiSuccess({
      total: countResult.rows[0].total,
      limit,
      offset,
      audit_logs: result.rows,
    });
  } catch (error) {
    return handleApiError(error, "Get audit logs error");
  }
}
