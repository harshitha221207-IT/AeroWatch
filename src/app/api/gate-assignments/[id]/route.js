import { withTransaction } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { getClientIp, logAudit } from "@/lib/audit";
import { GATE_ASSIGNMENT_STATUSES } from "@/lib/constants";
import {
  apiSuccess,
  badRequest,
  conflict,
  handleApiError,
  notFound,
  parseJsonBody,
} from "@/lib/errors";
import { PERMISSIONS } from "@/lib/rbac";
import { parsePositiveInt, validateEnum } from "@/lib/validation";

const ASSIGNMENT_SELECT = `
  SELECT ga.id, ga.flight_id, ga.gate_id, ga.assigned_by,
         u.full_name AS assigned_by_name,
         ga.assigned_at, ga.released_at, ga.status,
         f.flight_number, f.flight_type, f.origin, f.destination,
         f.scheduled_time, f.actual_time, f.status AS flight_status,
         f.airline_id, a.airline_name, a.airline_code,
         g.gate_number, g.status AS gate_status,
         g.terminal_id, t.terminal_name, t.terminal_code
  FROM gate_assignments ga
  JOIN flights f ON ga.flight_id = f.id
  LEFT JOIN airlines a ON f.airline_id = a.id
  JOIN gates g ON ga.gate_id = g.id
  LEFT JOIN terminals t ON g.terminal_id = t.id
  LEFT JOIN users u ON ga.assigned_by = u.id
`;

const NON_ASSIGNABLE_FLIGHT_STATUSES = new Set(["Departed", "Arrived", "Cancelled"]);

export async function PATCH(request, { params }) {
  try {
    const user = await requireAuth(request, {
      permission: PERMISSIONS.GATE_ASSIGNMENTS_MANAGE,
    });

    const { id } = await params;
    const assignmentId = parsePositiveInt(id, "id");

    const body = await parseJsonBody(request);
    const unknownFields = Object.keys(body).filter(
      (field) => !["gate_id", "status"].includes(field)
    );

    if (unknownFields.length > 0) {
      throw badRequest(
        `Unsupported fields: ${unknownFields.join(", ")}`,
        null,
        "VALIDATION_ERROR"
      );
    }

    const hasGateId = body.gate_id !== undefined;
    const hasStatus = body.status !== undefined;

    if (!hasGateId && !hasStatus) {
      throw badRequest(
        "Provide gate_id to reassign or status='Released' to release the assignment",
        null,
        "NO_UPDATES"
      );
    }

    const nextGateId = hasGateId ? parsePositiveInt(body.gate_id, "gate_id") : null;
    const nextStatus = hasStatus
      ? validateEnum(body.status, GATE_ASSIGNMENT_STATUSES, "status")
      : null;

    if (hasGateId && nextStatus === "Released") {
      throw badRequest(
        "Cannot provide gate_id while setting status to Released",
        null,
        "CONFLICTING_UPDATE"
      );
    }

    if (hasGateId && hasStatus && nextStatus !== "Released") {
      throw badRequest(
        "A reassignment request cannot include a status other than 'Released'",
        null,
        "CONFLICTING_UPDATE"
      );
    }

    if (!hasGateId && nextStatus !== "Released") {
      throw badRequest(
        "Without gate_id, status can only be updated to 'Released'",
        null,
        "INVALID_STATUS_TRANSITION"
      );
    }

    const ipAddress = getClientIp(request);

    const result = await withTransaction(async (client) => {
      const existingRes = await client.query(
        `SELECT id, flight_id, gate_id, status
         FROM gate_assignments
         WHERE id = $1
         FOR UPDATE`,
        [assignmentId]
      );

      if (existingRes.rows.length === 0) {
        throw notFound("Gate assignment not found", "ASSIGNMENT_NOT_FOUND");
      }

      const existing = existingRes.rows[0];

      if (existing.status !== "Active") {
        throw badRequest(
          `Cannot modify a gate assignment with status '${existing.status}'`,
          null,
          "ASSIGNMENT_NOT_ACTIVE"
        );
      }

      const flightRes = await client.query(
        "SELECT id, flight_number, status, gate_id FROM flights WHERE id = $1 FOR UPDATE",
        [existing.flight_id]
      );
      const flight = flightRes.rows[0];

      if (hasGateId) {
        if (NON_ASSIGNABLE_FLIGHT_STATUSES.has(flight.status)) {
          throw badRequest(
            `Cannot reassign gate for a flight with status '${flight.status}'`,
            null,
            "FLIGHT_NOT_ASSIGNABLE"
          );
        }

        if (nextGateId === existing.gate_id) {
          throw badRequest(
            "Flight is already assigned to this gate",
            null,
            "SAME_GATE"
          );
        }

        const gateIds = [existing.gate_id, nextGateId].sort(
          (first, second) => first - second
        );
        const gateResult = await client.query(
          `SELECT id, gate_number, status
           FROM gates
           WHERE id = ANY($1::int[])
           ORDER BY id ASC
           FOR UPDATE`,
          [gateIds]
        );
        const newGate = gateResult.rows.find(
          (gate) => gate.id === nextGateId
        );

        if (!newGate) {
          throw badRequest(
            "Referenced gate_id does not exist",
            null,
            "INVALID_GATE"
          );
        }
        if (newGate.status === "Maintenance") {
          throw badRequest(
            "Target gate is currently under Maintenance",
            null,
            "GATE_IN_MAINTENANCE"
          );
        }

        const activeOnTargetGate = await client.query(
          `SELECT id FROM gate_assignments
           WHERE gate_id = $1 AND status = 'Active'
           FOR UPDATE`,
          [nextGateId]
        );
        if (activeOnTargetGate.rows.length > 0 || newGate.status === "Occupied") {
          throw conflict(
            "Target gate is already occupied",
            null,
            "GATE_OCCUPIED"
          );
        }

        await client.query(
          `UPDATE gate_assignments
           SET status = 'Changed', released_at = CURRENT_TIMESTAMP
           WHERE id = $1`,
          [assignmentId]
        );

        const newAssignRes = await client.query(
          `INSERT INTO gate_assignments (flight_id, gate_id, assigned_by, status)
           VALUES ($1, $2, $3, 'Active')
           RETURNING id`,
          [existing.flight_id, nextGateId, user.id]
        );

        await client.query("UPDATE flights SET gate_id = $1 WHERE id = $2", [
          nextGateId,
          existing.flight_id,
        ]);

        const oldGateActive = await client.query(
          `SELECT id
           FROM gate_assignments
           WHERE gate_id = $1
             AND status = 'Active'
             AND id <> $2
           LIMIT 1`,
          [existing.gate_id, assignmentId]
        );

        if (oldGateActive.rows.length === 0) {
          await client.query(
            `UPDATE gates SET status = 'Available'
             WHERE id = $1 AND status = 'Occupied'`,
            [existing.gate_id]
          );
        }
        await client.query(
          "UPDATE gates SET status = 'Occupied' WHERE id = $1",
          [nextGateId]
        );

        const newAssignmentId = newAssignRes.rows[0].id;
        const fullRes = await client.query(
          `${ASSIGNMENT_SELECT} WHERE ga.id = $1`,
          [newAssignmentId]
        );
        const assignment = fullRes.rows[0];

        await logAudit({
          userId: user.id,
          action: "GATE_REASSIGNED",
          entityType: "gate_assignment",
          entityId: newAssignmentId,
          details: {
            previous_assignment_id: assignmentId,
            flight_id: existing.flight_id,
            flight_number: flight.flight_number,
            previous_gate_id: existing.gate_id,
            new_gate_id: nextGateId,
            new_gate_number: newGate.gate_number,
          },
          ipAddress,
          client,
        });

        return {
          message: "Gate reassigned successfully",
          gate_assignment: assignment,
          previous_assignment_id: assignmentId,
        };
      }

      // Release flow (status === 'Released')
      await client.query("SELECT id FROM gates WHERE id = $1 FOR UPDATE", [
        existing.gate_id,
      ]);

      await client.query(
        `UPDATE gate_assignments
         SET status = 'Released', released_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [assignmentId]
      );

      const oldGateActive = await client.query(
        `SELECT id
         FROM gate_assignments
         WHERE gate_id = $1
           AND status = 'Active'
           AND id <> $2
         LIMIT 1`,
        [existing.gate_id, assignmentId]
      );

      if (oldGateActive.rows.length === 0) {
        await client.query(
          `UPDATE gates SET status = 'Available'
           WHERE id = $1 AND status = 'Occupied'`,
          [existing.gate_id]
        );
      }

      if (flight && flight.gate_id === existing.gate_id) {
        await client.query("UPDATE flights SET gate_id = NULL WHERE id = $1", [
          existing.flight_id,
        ]);
      }

      const fullRes = await client.query(
        `${ASSIGNMENT_SELECT} WHERE ga.id = $1`,
        [assignmentId]
      );
      const releasedAssignment = fullRes.rows[0];

      await logAudit({
        userId: user.id,
        action: "GATE_ASSIGNMENT_RELEASED",
        entityType: "gate_assignment",
        entityId: assignmentId,
        details: {
          flight_id: existing.flight_id,
          flight_number: flight?.flight_number,
          gate_id: existing.gate_id,
        },
        ipAddress,
        client,
      });

      return {
        message: "Gate assignment released successfully",
        gate_assignment: releasedAssignment,
      };
    });

    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error, "Update gate assignment error");
  }
}
