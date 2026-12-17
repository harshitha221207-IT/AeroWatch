
import pool, { withTransaction } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { getClientIp, logAudit } from "@/lib/audit";
import { INCIDENT_SEVERITIES, INCIDENT_STATUSES } from "@/lib/constants";
import {
  apiSuccess,
  badRequest,
  handleApiError,
  parseJsonBody,
} from "@/lib/errors";
import { PERMISSIONS, ROLES } from "@/lib/rbac";
import {
  parsePositiveInt,
  requireFields,
  validateEnum,
  validateString,
} from "@/lib/validation";

const INCIDENT_SELECT = `
  SELECT
    i.id,
    i.title,
    i.description,
    i.category,
    i.severity,
    i.status,
    i.flight_id,
    f.flight_number,
    i.equipment_id,
    e.equipment_name,
    i.reported_by,
    reporter.full_name AS reporter_name,
    i.assigned_to,
    assignee.full_name AS assignee_name,
    i.created_at,
    i.updated_at,
    i.resolved_at
  FROM incidents i
  LEFT JOIN flights f ON i.flight_id = f.id
  LEFT JOIN equipment e ON i.equipment_id = e.id
  LEFT JOIN users reporter ON i.reported_by = reporter.id
  LEFT JOIN users assignee ON i.assigned_to = assignee.id
`;

export async function GET(request) {
  try {
    const user = await requireAuth(request, {
      permission: PERMISSIONS.INCIDENTS_VIEW,
    });

    const { searchParams } = new URL(request.url);

    const search = searchParams.get("search")?.trim() || "";
    const severityParam = searchParams.get("severity");
    const statusParam = searchParams.get("status");
    const category = searchParams.get("category")?.trim() || "";
    const flightParam = searchParams.get("flight_id");
    const equipmentParam = searchParams.get("equipment_id");

    const conditions = [];
    const params = [];

    if (user.role_name === ROLES.MAINTENANCE_TEAM) {
      params.push(user.id);
      conditions.push(`i.assigned_to = $${params.length}`);
    }

    if (search) {
      params.push(`%${search}%`);
      conditions.push(
        `(i.title ILIKE $${params.length}
          OR i.description ILIKE $${params.length}
          OR i.category ILIKE $${params.length})`
      );
    }

    if (severityParam) {
      params.push(
        validateEnum(severityParam, INCIDENT_SEVERITIES, "severity")
      );
      conditions.push(`i.severity = $${params.length}`);
    }

    if (statusParam) {
      params.push(
        validateEnum(statusParam, INCIDENT_STATUSES, "status")
      );
      conditions.push(`i.status = $${params.length}`);
    }

    if (category) {
      params.push(category);
      conditions.push(`LOWER(i.category) = LOWER($${params.length})`);
    }

    if (flightParam) {
      params.push(parsePositiveInt(flightParam, "flight_id"));
      conditions.push(`i.flight_id = $${params.length}`);
    }

    if (equipmentParam) {
      params.push(parsePositiveInt(equipmentParam, "equipment_id"));
      conditions.push(`i.equipment_id = $${params.length}`);
    }

    const whereClause =
      conditions.length > 0
        ? `WHERE ${conditions.join(" AND ")}`
        : "";

    const result = await pool.query(
      `${INCIDENT_SELECT}
       ${whereClause}
       ORDER BY i.created_at DESC, i.id DESC`,
      params
    );

    return apiSuccess({ incidents: result.rows });
  } catch (error) {
    return handleApiError(error, "List incidents error");
  }
}

export async function POST(request) {
  try {
    const user = await requireAuth(request, {
      permission: PERMISSIONS.INCIDENTS_CREATE,
    });

    const body = await parseJsonBody(request);

    requireFields(body, ["title", "description", "category"]);

    const title = validateString(body.title, "title", {
      minLength: 3,
      maxLength: 200,
    });

    const description = validateString(body.description, "description", {
      minLength: 5,
      maxLength: 5000,
    });

    const category = validateString(body.category, "category", {
      minLength: 2,
      maxLength: 100,
    });

    const severity =
      body.severity === undefined
        ? "Medium"
        : validateEnum(
            body.severity,
            INCIDENT_SEVERITIES,
            "severity"
          );

    const flightId =
      body.flight_id === undefined || body.flight_id === null
        ? null
        : parsePositiveInt(body.flight_id, "flight_id");

    const equipmentId =
      body.equipment_id === undefined || body.equipment_id === null
        ? null
        : parsePositiveInt(body.equipment_id, "equipment_id");

    const ipAddress = getClientIp(request);

    const incident = await withTransaction(async (client) => {
      if (flightId !== null) {
        const flightResult = await client.query(
          "SELECT id FROM flights WHERE id = $1",
          [flightId]
        );

        if (flightResult.rows.length === 0) {
          throw badRequest(
            "Referenced flight_id does not exist",
            null,
            "INVALID_FLIGHT"
          );
        }
      }

      if (equipmentId !== null) {
        const equipmentResult = await client.query(
          "SELECT id FROM equipment WHERE id = $1",
          [equipmentId]
        );

        if (equipmentResult.rows.length === 0) {
          throw badRequest(
            "Referenced equipment_id does not exist",
            null,
            "INVALID_EQUIPMENT"
          );
        }
      }

      const insertResult = await client.query(
        `INSERT INTO incidents (
          title,
          description,
          category,
          severity,
          status,
          flight_id,
          equipment_id,
          reported_by,
          updated_at
        )
        VALUES ($1, $2, $3, $4, 'Open', $5, $6, $7, CURRENT_TIMESTAMP)
        RETURNING id`,
        [
          title,
          description,
          category,
          severity,
          flightId,
          equipmentId,
          user.id,
        ]
      );

      const incidentId = insertResult.rows[0].id;

      await client.query(
        `INSERT INTO incident_updates (
          incident_id,
          updated_by,
          update_message,
          previous_status,
          new_status
        )
        VALUES ($1, $2, $3, $4, $5)`,
        [
          incidentId,
          user.id,
          "Incident reported",
          null,
          "Open",
        ]
      );

      const fullResult = await client.query(
        `${INCIDENT_SELECT} WHERE i.id = $1`,
        [incidentId]
      );

      const createdIncident = fullResult.rows[0];

      await logAudit({
        userId: user.id,
        action: "INCIDENT_CREATED",
        entityType: "incident",
        entityId: incidentId,
        details: {
          title,
          category,
          severity,
          flight_id: flightId,
          equipment_id: equipmentId,
        },
        ipAddress,
        client,
      });

      return createdIncident;
    });

    return apiSuccess(
      {
        message: "Incident reported successfully",
        incident,
      },
      201
    );
  } catch (error) {
    return handleApiError(error, "Create incident error");
  }
}
