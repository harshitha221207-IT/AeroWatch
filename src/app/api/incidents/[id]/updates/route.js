
import pool from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import {
  apiSuccess,
  handleApiError,
  notFound,
} from "@/lib/errors";
import { PERMISSIONS, ROLES } from "@/lib/rbac";
import { parsePositiveInt } from "@/lib/validation";

// GET: Retrieve the complete update history of an incident
export async function GET(request, { params }) {
  try {
    const user = await requireAuth(request, {
      permission: PERMISSIONS.INCIDENTS_VIEW,
    });

    const { id: rawId } = await params;
    const id = parsePositiveInt(rawId, "Incident ID");

    const incidentValues = [id];
    let incidentQuery =
      "SELECT id FROM incidents WHERE id = $1";

    if (user.role_name === ROLES.MAINTENANCE_TEAM) {
      incidentValues.push(user.id);
      incidentQuery += " AND assigned_to = $2";
    }

    const incidentResult = await pool.query(
      incidentQuery,
      incidentValues
    );

    if (incidentResult.rows.length === 0) {
      throw notFound("Incident not found");
    }

    const result = await pool.query(
      `SELECT
         iu.id,
         iu.incident_id,
         iu.updated_by,
         u.full_name AS updated_by_name,
         iu.update_message,
         iu.previous_status,
         iu.new_status,
         iu.created_at
       FROM incident_updates iu
       LEFT JOIN users u ON iu.updated_by = u.id
       WHERE iu.incident_id = $1
       ORDER BY iu.created_at DESC, iu.id DESC`,
      [id]
    );

    return apiSuccess({
      incident_id: id,
      updates: result.rows,
    });
  } catch (error) {
    return handleApiError(error, "Get incident updates error");
  }
}
