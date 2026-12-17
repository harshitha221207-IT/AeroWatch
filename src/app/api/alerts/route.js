
import pool, { withTransaction } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { getClientIp, logAudit } from "@/lib/audit";
import {
  apiSuccess,
  badRequest,
  handleApiError,
  parseJsonBody,
} from "@/lib/errors";
import { PERMISSIONS, ROLES } from "@/lib/rbac";
import {
  parsePositiveInt,
  validateString,
} from "@/lib/validation";

const ALERT_SELECT = `
  SELECT
    a.id,
    a.title,
    a.message,
    a.alert_type,
    a.severity,
    a.incident_id,
    i.title AS incident_title,
    a.flight_id,
    f.flight_number,
    a.is_read,
    a.created_at
  FROM alerts a
  LEFT JOIN incidents i ON a.incident_id = i.id
  LEFT JOIN flights f ON a.flight_id = f.id
`;

// GET: Fetch and filter alerts
export async function GET(request) {
  try {
    const user = await requireAuth(request, {
      permission: PERMISSIONS.ALERTS_VIEW,
    });

    const { searchParams } = new URL(request.url);

    const search = searchParams.get("search");
    const severity = searchParams.get("severity");
    const alertType = searchParams.get("alert_type");
    const isRead = searchParams.get("is_read");
    const incidentId = searchParams.get("incident_id");
    const flightId = searchParams.get("flight_id");

    const conditions = [];
    const values = [];

    if (user.role_name === ROLES.MAINTENANCE_TEAM) {
      values.push(user.id);
      conditions.push(
        `EXISTS (
          SELECT 1
          FROM incidents i
          WHERE i.id = a.incident_id
            AND i.assigned_to = $${values.length}
        )`
      );
    }

    if (search) {
      values.push(`%${search.trim()}%`);
      conditions.push(
        `(a.title ILIKE $${values.length} OR a.message ILIKE $${values.length})`
      );
    }

    if (severity) {
      values.push(severity);
      conditions.push(`a.severity = $${values.length}`);
    }

    if (alertType) {
      values.push(alertType);
      conditions.push(`a.alert_type = $${values.length}`);
    }

    if (isRead !== null) {
      if (!["true", "false"].includes(isRead)) {
        throw badRequest("is_read must be true or false");
      }

      values.push(isRead === "true");
      conditions.push(`a.is_read = $${values.length}`);
    }

    if (incidentId) {
      values.push(parsePositiveInt(incidentId, "Incident ID"));
      conditions.push(`a.incident_id = $${values.length}`);
    }

    if (flightId) {
      values.push(parsePositiveInt(flightId, "Flight ID"));
      conditions.push(`a.flight_id = $${values.length}`);
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const result = await pool.query(
      `${ALERT_SELECT}
       ${whereClause}
       ORDER BY a.created_at DESC NULLS LAST, a.id DESC`,
      values
    );

    return apiSuccess({
      total: result.rows.length,
      alerts: result.rows,
    });
  } catch (error) {
    return handleApiError(error, "Get alerts error");
  }
}

// POST: Create a new alert
export async function POST(request) {
  try {
    const user = await requireAuth(request, {
      permission: PERMISSIONS.ALERTS_MANAGE,
    });

    const body = await parseJsonBody(request);

    const title = validateString(body.title, "Title", {
      minLength: 3,
      maxLength: 200,
    });

    const message = validateString(body.message, "Message", {
      minLength: 3,
      maxLength: 5000,
    });

    const alertType = validateString(body.alert_type, "Alert type", {
      minLength: 2,
      maxLength: 100,
    });

    const severity = body.severity === undefined
      ? "Medium"
      : validateString(body.severity, "Severity", {
          minLength: 2,
          maxLength: 50,
        });

    const incidentId = body.incident_id == null
      ? null
      : parsePositiveInt(body.incident_id, "Incident ID");

    const flightId = body.flight_id == null
      ? null
      : parsePositiveInt(body.flight_id, "Flight ID");

    const result = await withTransaction(async (client) => {
      const inserted = await client.query(
        `INSERT INTO alerts
          (title, message, alert_type, severity,
           incident_id, flight_id, is_read)
         VALUES ($1, $2, $3, $4, $5, $6, FALSE)
         RETURNING id`,
        [title, message, alertType, severity, incidentId, flightId]
      );

      const alertId = inserted.rows[0].id;

      await logAudit({
        userId: user.id,
        action: "ALERT_CREATED",
        entityType: "alert",
        entityId: alertId,
        details: {
          title,
          alert_type: alertType,
          severity,
          incident_id: incidentId,
          flight_id: flightId,
        },
        ipAddress: getClientIp(request),
        client,
      });

      const alert = await client.query(
        `${ALERT_SELECT} WHERE a.id = $1`,
        [alertId]
      );

      return alert.rows[0];
    });

    return apiSuccess({
      message: "Alert created successfully",
      alert: result,
    }, 201);
  } catch (error) {
    return handleApiError(error, "Create alert error");
  }
}
