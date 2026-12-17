
import pool, { withTransaction } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { getClientIp, logAudit } from "@/lib/audit";
import {
  apiSuccess,
  badRequest,
  forbidden,
  handleApiError,
  notFound,
  parseJsonBody,
} from "@/lib/errors";
import { PERMISSIONS } from "@/lib/rbac";
import {
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
} from "@/lib/constants";
import {
  parsePositiveInt,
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

// GET: Fetch a single incident
export async function GET(request, { params }) {
  try {
    const user = await requireAuth(request, {
      permission: PERMISSIONS.INCIDENTS_VIEW,
    });

    const { id: rawId } = await params;
    const id = parsePositiveInt(rawId, "Incident ID");

    let query = `${INCIDENT_SELECT} WHERE i.id = $1`;
    const values = [id];

    // Maintenance Team can view only incidents assigned to them.
    if (user.role_name === "Maintenance Team") {
      query += " AND i.assigned_to = $2";
      values.push(user.id);
    }

    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      throw notFound("Incident not found");
    }

    return apiSuccess({ incident: result.rows[0] });
  } catch (error) {
    return handleApiError(error, "Get incident error");
  }
}

// PATCH: Update assignment, status, severity or progress message
export async function PATCH(request, { params }) {
  try {
    const user = await requireAuth(request);

    const isMaintenanceTeam =
      user.role_name === "Maintenance Team";

    const { id: rawId } = await params;
    const id = parsePositiveInt(rawId, "Incident ID");

    const body = await parseJsonBody(request);

    const allowedFields = [
      "assigned_to",
      "status",
      "severity",
      "update_message",
    ];

    const unknownFields = Object.keys(body).filter(
      (key) => !allowedFields.includes(key)
    );

    if (unknownFields.length > 0) {
      throw badRequest(
        `Unsupported fields: ${unknownFields.join(", ")}`
      );
    }

    // Maintenance Team cannot assign incidents or change severity.
    if (
      isMaintenanceTeam &&
      (Object.hasOwn(body, "assigned_to") ||
        Object.hasOwn(body, "severity"))
    ) {
      throw forbidden(
        "Maintenance Team cannot assign incidents or change incident severity."
      );
    }

    const hasAssignment = Object.hasOwn(body, "assigned_to");
    const hasStatus = Object.hasOwn(body, "status");
    const hasSeverity = Object.hasOwn(body, "severity");
    const hasUpdateMessage = Object.hasOwn(body, "update_message");

    if (
      !hasAssignment &&
      !hasStatus &&
      !hasSeverity &&
      !hasUpdateMessage
    ) {
      throw badRequest("Provide at least one field to update");
    }

    // Check permission for each operation.
    if (hasAssignment) {
      await requireAuth(request, {
        permission: PERMISSIONS.INCIDENTS_ASSIGN,
      });
    }

    if (hasStatus) {
      const requestedStatus = validateEnum(
        body.status,
        INCIDENT_STATUSES,
        "Status"
      );

      if (requestedStatus === "Closed") {
        await requireAuth(request, {
          permission: PERMISSIONS.INCIDENTS_CLOSE,
        });
      } else {
        await requireAuth(request, {
          permission: PERMISSIONS.INCIDENTS_UPDATE,
        });
      }
    }

    if (hasSeverity) {
      await requireAuth(request, {
        permission: PERMISSIONS.INCIDENTS_ESCALATE,
      });
    }

    if (hasUpdateMessage) {
      await requireAuth(request, {
        permission: PERMISSIONS.INCIDENTS_UPDATE,
      });
    }

    let assignedTo = null;

    if (hasAssignment && body.assigned_to !== null) {
      assignedTo = parsePositiveInt(
        body.assigned_to,
        "Assigned user ID"
      );
    }

    const severity = hasSeverity
      ? validateEnum(
          body.severity,
          INCIDENT_SEVERITIES,
          "Severity"
        )
      : undefined;

    const status = hasStatus
      ? validateEnum(
          body.status,
          INCIDENT_STATUSES,
          "Status"
        )
      : undefined;

    const updateMessage = hasUpdateMessage
      ? validateString(body.update_message, "Update message", {
          minLength: 3,
          maxLength: 1000,
        })
      : null;

    const result = await withTransaction(async (client) => {
      const existingResult = await client.query(
        `SELECT * FROM incidents WHERE id = $1 FOR UPDATE`,
        [id]
      );

      if (existingResult.rows.length === 0) {
        throw notFound("Incident not found");
      }

      const existing = existingResult.rows[0];

      // Maintenance Team can modify only incidents assigned to them.
      if (
        isMaintenanceTeam &&
        Number(existing.assigned_to) !== Number(user.id)
      ) {
        throw notFound("Incident not found");
      }

      const updates = [];
      const messages = [];

      if (hasAssignment) {
        if (assignedTo !== null) {
          const assigneeResult = await client.query(
            `SELECT id, full_name
             FROM users
             WHERE id = $1 AND is_active = TRUE`,
            [assignedTo]
          );

          if (assigneeResult.rows.length === 0) {
            throw badRequest(
              "Assigned user does not exist or is inactive"
            );
          }
        }

        if (existing.assigned_to !== assignedTo) {
          updates.push(["assigned_to", assignedTo]);

          messages.push(
            assignedTo === null
              ? "Incident unassigned"
              : `Incident assigned to user ${assignedTo}`
          );

          if (
            !hasStatus &&
            existing.status === "Open" &&
            assignedTo !== null
          ) {
            updates.push(["status", "Assigned"]);
            messages.push("Status changed to Assigned");
          }
        }
      }

      if (hasSeverity && existing.severity !== severity) {
        updates.push(["severity", severity]);
        messages.push(
          `Severity changed from ${existing.severity} to ${severity}`
        );
      }

      if (hasStatus && existing.status !== status) {
        updates.push(["status", status]);
        messages.push(
          `Status changed from ${existing.status} to ${status}`
        );
      }

      const message = updateMessage || messages.join("; ");

      // Allow progress notes even when no incident field changes.
      if (updates.length === 0 && !updateMessage) {
        return {
          unchanged: true,
          incident: existing,
        };
      }

      if (updates.length > 0) {
        const setClauses = [];
        const values = [];

        for (const [column, value] of updates) {
          values.push(value);
          setClauses.push(`${column} = $${values.length}`);
        }

        values.push(id);
        setClauses.push("updated_at = CURRENT_TIMESTAMP");

        if (status === "Resolved" || status === "Closed") {
          setClauses.push("resolved_at = CURRENT_TIMESTAMP");
        } else if (hasStatus && status !== undefined) {
          setClauses.push("resolved_at = NULL");
        }

        await client.query(
          `UPDATE incidents
           SET ${setClauses.join(", ")}
           WHERE id = $${values.length}`,
          values
        );
      }

      const previousStatus = existing.status;

      const updatedStatus =
        status ??
        (updates.some(([column]) => column === "status")
          ? "Assigned"
          : existing.status);

      await client.query(
        `INSERT INTO incident_updates
          (incident_id, updated_by, update_message,
           previous_status, new_status)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          id,
          user.id,
          message || "Incident progress updated",
          previousStatus,
          updatedStatus,
        ]
      );

      await logAudit({
        userId: user.id,
        action: "INCIDENT_UPDATED",
        entityType: "incident",
        entityId: id,
        details: {
          changes: updates,
          update_message: message,
        },
        ipAddress: getClientIp(request),
        client,
      });

      const updatedResult = await client.query(
        `${INCIDENT_SELECT} WHERE i.id = $1`,
        [id]
      );

      return {
        unchanged: false,
        incident: updatedResult.rows[0],
      };
    });

    return apiSuccess({
      message: result.unchanged
        ? "Incident is already up to date"
        : "Incident updated successfully",
      incident: result.incident,
    });
  } catch (error) {
    return handleApiError(error, "Update incident error");
  }
}
