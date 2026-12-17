
import pool, { withTransaction } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { getClientIp, logAudit } from "@/lib/audit";
import {
  apiSuccess,
  badRequest,
  handleApiError,
  notFound,
  parseJsonBody,
} from "@/lib/errors";
import { PERMISSIONS, ROLES } from "@/lib/rbac";
import { parsePositiveInt, validateBoolean } from "@/lib/validation";

// PATCH: Acknowledge an alert
export async function PATCH(request, { params }) {
  try {
    const user = await requireAuth(request);

    const { id: rawId } = await params;
    const id = parsePositiveInt(rawId, "Alert ID");

    const body = await parseJsonBody(request);

    const unknownFields = Object.keys(body).filter(
      (key) => key !== "is_read"
    );

    if (unknownFields.length > 0) {
      throw badRequest(
        `Unsupported fields: ${unknownFields.join(", ")}`
      );
    }

    if (!Object.hasOwn(body, "is_read")) {
      throw badRequest("is_read is required");
    }

    const isRead = validateBoolean(body.is_read, "is_read");

    if (isRead) {
      await requireAuth(request, {
        permission: PERMISSIONS.ALERTS_ACKNOWLEDGE,
      });
    } else {
      await requireAuth(request, {
        permission: PERMISSIONS.ALERTS_MANAGE,
      });
    }

    const result = await withTransaction(async (client) => {
      const values = [id];
      let scopeClause = "";

      if (user.role_name === ROLES.MAINTENANCE_TEAM) {
        values.push(user.id);
        scopeClause = ` AND EXISTS (
          SELECT 1
          FROM incidents i
          WHERE i.id = alerts.incident_id
            AND i.assigned_to = $2
        )`;
      }

      const existingResult = await client.query(
        `SELECT * FROM alerts WHERE id = $1${scopeClause} FOR UPDATE`,
        values
      );

      if (existingResult.rows.length === 0) {
        throw notFound("Alert not found");
      }

      const existing = existingResult.rows[0];

      if (existing.is_read === isRead) {
        return { unchanged: true, alert: existing };
      }

      await client.query(
        `UPDATE alerts
         SET is_read = $1
         WHERE id = $2`,
        [isRead, id]
      );

      await logAudit({
        userId: user.id,
        action: isRead ? "ALERT_ACKNOWLEDGED" : "ALERT_MARKED_UNREAD",
        entityType: "alert",
        entityId: id,
        details: {
          previous_is_read: existing.is_read,
          new_is_read: isRead,
        },
        ipAddress: getClientIp(request),
        client,
      });

      const updated = await client.query(
        "SELECT * FROM alerts WHERE id = $1",
        [id]
      );

      return {
        unchanged: false,
        alert: updated.rows[0],
      };
    });

    return apiSuccess({
      message: result.unchanged
        ? "Alert already has the requested status"
        : isRead
          ? "Alert acknowledged successfully"
          : "Alert marked as unread successfully",
      alert: result.alert,
    });
  } catch (error) {
    return handleApiError(error, "Update alert error");
  }
}
