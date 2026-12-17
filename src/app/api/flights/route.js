import pool, { withTransaction } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { getClientIp, logAudit } from "@/lib/audit";
import { FLIGHT_STATUSES, FLIGHT_TYPES } from "@/lib/constants";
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
  validateCode,
  validateEnum,
  validateString,
  validateTimestamp,
} from "@/lib/validation";

const FLIGHT_SELECT = `
  SELECT f.id, f.airline_id, a.airline_name, a.airline_code,
         f.flight_number, f.flight_type, f.origin, f.destination,
         f.scheduled_time, f.actual_time, f.gate_id,
         g.gate_number, g.status AS gate_status,
         g.terminal_id, t.terminal_name, t.terminal_code,
         f.status, f.created_at
  FROM flights f
  LEFT JOIN airlines a ON f.airline_id = a.id
  LEFT JOIN gates g ON f.gate_id = g.id
  LEFT JOIN terminals t ON g.terminal_id = t.id
`;

export async function GET(request) {
  try {
    await requireAuth(request, {
      permission: PERMISSIONS.FLIGHTS_VIEW,
    });

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || "";
    const airlineIdParam = searchParams.get("airline_id");
    const statusParam = searchParams.get("status");
    const flightTypeParam = searchParams.get("flight_type");
    const gateIdParam = searchParams.get("gate_id");
    const terminalIdParam = searchParams.get("terminal_id");

    const conditions = [];
    const params = [];

    if (search) {
      params.push(`%${search}%`);
      conditions.push(
        `(f.flight_number ILIKE $${params.length}
          OR f.origin ILIKE $${params.length}
          OR f.destination ILIKE $${params.length}
          OR a.airline_name ILIKE $${params.length}
          OR a.airline_code ILIKE $${params.length})`
      );
    }

    if (airlineIdParam !== null && airlineIdParam !== "") {
      params.push(parsePositiveInt(airlineIdParam, "airline_id"));
      conditions.push(`f.airline_id = $${params.length}`);
    }

    if (statusParam !== null && statusParam !== "") {
      params.push(validateEnum(statusParam, FLIGHT_STATUSES, "status"));
      conditions.push(`f.status = $${params.length}`);
    }

    if (flightTypeParam !== null && flightTypeParam !== "") {
      params.push(validateEnum(flightTypeParam, FLIGHT_TYPES, "flight_type"));
      conditions.push(`f.flight_type = $${params.length}`);
    }

    if (gateIdParam !== null && gateIdParam !== "") {
      params.push(parsePositiveInt(gateIdParam, "gate_id"));
      conditions.push(`f.gate_id = $${params.length}`);
    }

    if (terminalIdParam !== null && terminalIdParam !== "") {
      params.push(parsePositiveInt(terminalIdParam, "terminal_id"));
      conditions.push(`g.terminal_id = $${params.length}`);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const result = await pool.query(
      `${FLIGHT_SELECT}
       ${whereClause}
       ORDER BY f.scheduled_time ASC, f.id ASC`,
      params
    );

    return apiSuccess({ flights: result.rows });
  } catch (error) {
    return handleApiError(error, "List flights error");
  }
}

export async function POST(request) {
  try {
    const user = await requireAuth(request, {
      permission: PERMISSIONS.FLIGHTS_CREATE,
    });

    const body = await parseJsonBody(request);
    requireFields(body, [
      "airline_id",
      "flight_number",
      "flight_type",
      "origin",
      "destination",
      "scheduled_time",
    ]);

    const airlineId = parsePositiveInt(body.airline_id, "airline_id");
    const flightNumber = validateCode(body.flight_number, "flight_number", {
      minLength: 2,
      maxLength: 20,
    });
    const flightType = validateEnum(body.flight_type, FLIGHT_TYPES, "flight_type");
    const origin = validateString(body.origin, "origin", {
      minLength: 2,
      maxLength: 100,
    });
    const destination = validateString(body.destination, "destination", {
      minLength: 2,
      maxLength: 100,
    });

    if (origin.toLowerCase() === destination.toLowerCase()) {
      throw badRequest(
        "origin and destination cannot be the same",
        null,
        "VALIDATION_ERROR"
      );
    }

    const scheduledTime = validateTimestamp(body.scheduled_time, "scheduled_time");
    const actualTime =
      body.actual_time === undefined || body.actual_time === null
        ? null
        : validateTimestamp(body.actual_time, "actual_time");

    const gateId =
      body.gate_id === undefined || body.gate_id === null
        ? null
        : parsePositiveInt(body.gate_id, "gate_id");

    const status =
      body.status === undefined
        ? "Scheduled"
        : validateEnum(body.status, FLIGHT_STATUSES, "status");

    const ipAddress = getClientIp(request);

    const createdFlight = await withTransaction(async (client) => {
      const airlineRes = await client.query(
        "SELECT id FROM airlines WHERE id = $1",
        [airlineId]
      );
      if (airlineRes.rows.length === 0) {
        throw badRequest(
          "Referenced airline_id does not exist",
          null,
          "INVALID_AIRLINE"
        );
      }

      if (gateId !== null) {
        const gateRes = await client.query(
          "SELECT id, status FROM gates WHERE id = $1 FOR UPDATE",
          [gateId]
        );
        if (gateRes.rows.length === 0) {
          throw badRequest(
            "Referenced gate_id does not exist",
            null,
            "INVALID_GATE"
          );
        }
        if (gateRes.rows[0].status === "Maintenance") {
          throw badRequest(
            "Referenced gate is currently under Maintenance",
            null,
            "GATE_IN_MAINTENANCE"
          );
        }
        const activeGateAssign = await client.query(
          "SELECT id FROM gate_assignments WHERE gate_id = $1 AND status = 'Active' LIMIT 1",
          [gateId]
        );
        if (activeGateAssign.rows.length > 0) {
          throw conflict(
            "Referenced gate already has an active flight assignment",
            null,
            "GATE_OCCUPIED"
          );
        }
      }

      const duplicate = await client.query(
        `SELECT id FROM flights
         WHERE UPPER(flight_number) = $1 AND scheduled_time = $2`,
        [flightNumber, scheduledTime]
      );
      if (duplicate.rows.length > 0) {
        throw conflict(
          "A flight with this flight_number and scheduled_time already exists",
          null,
          "FLIGHT_EXISTS"
        );
      }

      const insertRes = await client.query(
        `INSERT INTO flights (
           airline_id, flight_number, flight_type, origin, destination,
           scheduled_time, actual_time, gate_id, status
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id`,
        [
          airlineId,
          flightNumber,
          flightType,
          origin,
          destination,
          scheduledTime,
          actualTime,
          gateId,
          status,
        ]
      );

      const flightId = insertRes.rows[0].id;

      if (gateId !== null) {
        const assignmentRes = await client.query(
          `INSERT INTO gate_assignments (
             flight_id,
             gate_id,
             assigned_by,
             status
           )
           VALUES ($1, $2, $3, 'Active')
           RETURNING id`,
          [flightId, gateId, user.id]
        );

        await client.query(
          "UPDATE gates SET status = 'Occupied' WHERE id = $1",
          [gateId]
        );

        await logAudit({
          userId: user.id,
          action: "GATE_ASSIGNED",
          entityType: "gate_assignment",
          entityId: assignmentRes.rows[0].id,
          details: {
            flight_id: flightId,
            gate_id: gateId,
            source: "flight_create",
          },
          ipAddress,
          client,
        });
      }

      const fullRes = await client.query(`${FLIGHT_SELECT} WHERE f.id = $1`, [
        flightId,
      ]);
      const flight = fullRes.rows[0];

      await logAudit({
        userId: user.id,
        action: "FLIGHT_CREATED",
        entityType: "flight",
        entityId: flight.id,
        details: {
          flight_number: flight.flight_number,
          airline_id: flight.airline_id,
          flight_type: flight.flight_type,
          status: flight.status,
          gate_id: flight.gate_id,
        },
        ipAddress,
        client,
      });

      return flight;
    });

    return apiSuccess(
      {
        message: "Flight created successfully",
        flight: createdFlight,
      },
      201
    );
  } catch (error) {
    return handleApiError(error, "Create flight error");
  }
}
