import pool, { withTransaction } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { getClientIp, logAudit } from "@/lib/audit";
import { GATE_ASSIGNMENT_STATUSES } from "@/lib/constants";
import {
  apiSuccess,
  badRequest,
  conflict,
  handleApiError,
  parseJsonBody,
} from "@/lib/errors";
import { PERMISSIONS } from "@/lib/rbac";
import {
  parsePositiveInt,
  requireFields,
  validateEnum,
} from "@/lib/validation";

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

export async function GET(request) {
  try {
    await requireAuth(request, {
      permission: PERMISSIONS.GATES_VIEW,
    });

    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get("status");
    const flightIdParam = searchParams.get("flight_id");
    const gateIdParam = searchParams.get("gate_id");
    const terminalIdParam = searchParams.get("terminal_id");
    const airlineIdParam = searchParams.get("airline_id");
    const search = searchParams.get("search")?.trim() || "";

    const conditions = [];
    const params = [];

    if (statusParam !== null && statusParam !== "") {
      params.push(validateEnum(statusParam, GATE_ASSIGNMENT_STATUSES, "status"));
      conditions.push(`ga.status = $${params.length}`);
    }

    if (flightIdParam !== null && flightIdParam !== "") {
      params.push(parsePositiveInt(flightIdParam, "flight_id"));
      conditions.push(`ga.flight_id = $${params.length}`);
    }

    if (gateIdParam !== null && gateIdParam !== "") {
      params.push(parsePositiveInt(gateIdParam, "gate_id"));
      conditions.push(`ga.gate_id = $${params.length}`);
    }

    if (terminalIdParam !== null && terminalIdParam !== "") {
      params.push(parsePositiveInt(terminalIdParam, "terminal_id"));
      conditions.push(`g.terminal_id = $${params.length}`);
    }

    if (airlineIdParam !== null && airlineIdParam !== "") {
      params.push(parsePositiveInt(airlineIdParam, "airline_id"));
      conditions.push(`f.airline_id = $${params.length}`);
    }

    if (search) {
      params.push(`%${search}%`);
      conditions.push(
        `(f.flight_number ILIKE $${params.length}
          OR g.gate_number ILIKE $${params.length}
          OR t.terminal_code ILIKE $${params.length}
          OR a.airline_name ILIKE $${params.length}
          OR a.airline_code ILIKE $${params.length})`
      );
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const result = await pool.query(
      `${ASSIGNMENT_SELECT}
       ${whereClause}
       ORDER BY CASE WHEN ga.status = 'Active' THEN 0 ELSE 1 END, ga.assigned_at DESC, ga.id DESC`,
      params
    );

    return apiSuccess({ gate_assignments: result.rows });
  } catch (error) {
    return handleApiError(error, "List gate assignments error");
  }
}

export async function POST(request) {
  try {
    const user = await requireAuth(request, {
      permission: PERMISSIONS.GATE_ASSIGNMENTS_MANAGE,
    });

    const body = await parseJsonBody(request);
    const unknownFields = Object.keys(body).filter(
      (field) => !["flight_id", "gate_id"].includes(field)
    );

    if (unknownFields.length > 0) {
      throw badRequest(
        `Unsupported fields: ${unknownFields.join(", ")}`,
        null,
        "VALIDATION_ERROR"
      );
    }

    requireFields(body, ["flight_id", "gate_id"]);

    const flightId = parsePositiveInt(body.flight_id, "flight_id");
    const gateId = parsePositiveInt(body.gate_id, "gate_id");
    const ipAddress = getClientIp(request);

    const createdAssignment = await withTransaction(async (client) => {
      const flightRes = await client.query(
        "SELECT id, flight_number, status, gate_id FROM flights WHERE id = $1 FOR UPDATE",
        [flightId]
      );
      if (flightRes.rows.length === 0) {
        throw badRequest(
          "Referenced flight_id does not exist",
          null,
          "INVALID_FLIGHT"
        );
      }
      const flight = flightRes.rows[0];

      if (NON_ASSIGNABLE_FLIGHT_STATUSES.has(flight.status)) {
        throw badRequest(
          `Cannot assign a gate to a flight with status '${flight.status}'`,
          null,
          "FLIGHT_NOT_ASSIGNABLE"
        );
      }

      const gateRes = await client.query(
        "SELECT id, gate_number, status, terminal_id FROM gates WHERE id = $1 FOR UPDATE",
        [gateId]
      );
      if (gateRes.rows.length === 0) {
        throw badRequest(
          "Referenced gate_id does not exist",
          null,
          "INVALID_GATE"
        );
      }
      const gate = gateRes.rows[0];

      if (gate.status === "Maintenance") {
        throw badRequest(
          "Cannot assign a gate that is currently under Maintenance",
          null,
          "GATE_IN_MAINTENANCE"
        );
      }

      const existingFlightAssignment = await client.query(
        `SELECT id, gate_id FROM gate_assignments
         WHERE flight_id = $1 AND status = 'Active'
         FOR UPDATE`,
        [flightId]
      );
      if (existingFlightAssignment.rows.length > 0) {
        throw conflict(
          "Flight already has an active gate assignment. Use PATCH to reassign.",
          null,
          "FLIGHT_ALREADY_ASSIGNED"
        );
      }

      const existingGateAssignment = await client.query(
        `SELECT id, flight_id FROM gate_assignments
         WHERE gate_id = $1 AND status = 'Active'
         FOR UPDATE`,
        [gateId]
      );
      if (existingGateAssignment.rows.length > 0) {
        throw conflict(
          "Gate is already occupied by another active flight assignment",
          null,
          "GATE_OCCUPIED"
        );
      }

      if (gate.status === "Occupied" && flight.gate_id !== gateId) {
        throw conflict(
          "Gate is currently marked Occupied",
          null,
          "GATE_OCCUPIED"
        );
      }

      const insertRes = await client.query(
        `INSERT INTO gate_assignments (flight_id, gate_id, assigned_by, status)
         VALUES ($1, $2, $3, 'Active')
         RETURNING id`,
        [flightId, gateId, user.id]
      );

      await client.query("UPDATE flights SET gate_id = $1 WHERE id = $2", [
        gateId,
        flightId,
      ]);
      await client.query("UPDATE gates SET status = 'Occupied' WHERE id = $1", [
        gateId,
      ]);

      const assignmentId = insertRes.rows[0].id;
      const fullRes = await client.query(
        `${ASSIGNMENT_SELECT} WHERE ga.id = $1`,
        [assignmentId]
      );
      const assignment = fullRes.rows[0];

      await logAudit({
        userId: user.id,
        action: "GATE_ASSIGNED",
        entityType: "gate_assignment",
        entityId: assignment.id,
        details: {
          flight_id: flightId,
          flight_number: flight.flight_number,
          gate_id: gateId,
          gate_number: gate.gate_number,
          previous_flight_gate_id: flight.gate_id,
        },
        ipAddress,
        client,
      });

      return assignment;
    });

    return apiSuccess(
      {
        message: "Gate assigned successfully",
        gate_assignment: createdAssignment,
      },
      201
    );
  } catch (error) {
    return handleApiError(error, "Create gate assignment error");
  }
}
