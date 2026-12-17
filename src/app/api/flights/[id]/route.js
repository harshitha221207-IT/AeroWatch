
import pool, { buildUpdateSet, withTransaction } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { ROLES, PERMISSIONS } from "@/lib/rbac";
import { getClientIp, logAudit } from "@/lib/audit";
import { FLIGHT_STATUSES, FLIGHT_TYPES } from "@/lib/constants";
import {
  apiSuccess,
  badRequest,
  conflict,
  forbidden,
  handleApiError,
  notFound,
  parseJsonBody,
} from "@/lib/errors";
import {
  parsePositiveInt,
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

const TERMINAL_FLIGHT_STATUSES = new Set([
  "Departed",
  "Arrived",
  "Cancelled",
]);

export async function GET(request, { params }) {
  try {
    await requireAuth(request, {
      permission: PERMISSIONS.FLIGHTS_VIEW,
    });

    const { id } = await params;
    const flightId = parsePositiveInt(id, "id");

    const flightRes = await pool.query(
      `${FLIGHT_SELECT} WHERE f.id = $1`,
      [flightId]
    );

    if (flightRes.rows.length === 0) {
      throw notFound("Flight not found", "FLIGHT_NOT_FOUND");
    }

    const assignmentRes = await pool.query(
      `SELECT ga.id, ga.gate_id, g.gate_number, ga.assigned_by,
              u.full_name AS assigned_by_name, ga.assigned_at,
              ga.released_at, ga.status
       FROM gate_assignments ga
       LEFT JOIN gates g ON ga.gate_id = g.id
       LEFT JOIN users u ON ga.assigned_by = u.id
       WHERE ga.flight_id = $1
       ORDER BY ga.assigned_at DESC, ga.id DESC`,
      [flightId]
    );

    return apiSuccess({
      flight: flightRes.rows[0],
      gate_assignments: assignmentRes.rows,
    });
  } catch (error) {
    return handleApiError(error, "Get flight error");
  }
}

export async function PATCH(request, { params }) {
  try {
    const user = await requireAuth(request, {
      permission: PERMISSIONS.FLIGHTS_UPDATE,
    });

    const { id } = await params;
    const flightId = parsePositiveInt(id, "id");

    const body = await parseJsonBody(request);

    // Gate Coordinators can only change flight status to Boarding.
    if (user.role_name === ROLES.GATE_COORDINATOR) {
      const submittedFields = Object.keys(body);

      const hasInvalidFields = submittedFields.some(
        (field) => field !== "status"
      );

      if (hasInvalidFields) {
        throw forbidden(
          "Gate Coordinators can only update flight boarding status."
        );
      }

      if (body.status !== "Boarding") {
        throw forbidden(
          "Gate Coordinators can only change a flight status to Boarding."
        );
      }
    }

    const updates = [];
    const changedFields = [];

    let nextAirlineId;
    let nextFlightNumber;
    let nextFlightType;
    let nextOrigin;
    let nextDestination;
    let nextScheduledTime;
    let nextActualTime;
    let nextGateId;
    let nextStatus;

    if (body.airline_id !== undefined) {
      nextAirlineId = parsePositiveInt(body.airline_id, "airline_id");
      updates.push(["airline_id", nextAirlineId]);
      changedFields.push("airline_id");
    }

    if (body.flight_number !== undefined) {
      nextFlightNumber = validateCode(
        body.flight_number,
        "flight_number",
        { minLength: 2, maxLength: 20 }
      );
      updates.push(["flight_number", nextFlightNumber]);
      changedFields.push("flight_number");
    }

    if (body.flight_type !== undefined) {
      nextFlightType = validateEnum(
        body.flight_type,
        FLIGHT_TYPES,
        "flight_type"
      );
      updates.push(["flight_type", nextFlightType]);
      changedFields.push("flight_type");
    }

    if (body.origin !== undefined) {
      nextOrigin = validateString(body.origin, "origin", {
        minLength: 2,
        maxLength: 100,
      });
      updates.push(["origin", nextOrigin]);
      changedFields.push("origin");
    }

    if (body.destination !== undefined) {
      nextDestination = validateString(body.destination, "destination", {
        minLength: 2,
        maxLength: 100,
      });
      updates.push(["destination", nextDestination]);
      changedFields.push("destination");
    }

    if (body.scheduled_time !== undefined) {
      nextScheduledTime = validateTimestamp(
        body.scheduled_time,
        "scheduled_time"
      );
      updates.push(["scheduled_time", nextScheduledTime]);
      changedFields.push("scheduled_time");
    }

    if (body.actual_time !== undefined) {
      nextActualTime =
        body.actual_time === null
          ? null
          : validateTimestamp(body.actual_time, "actual_time");

      updates.push(["actual_time", nextActualTime]);
      changedFields.push("actual_time");
    }

    if (body.gate_id !== undefined) {
      nextGateId =
        body.gate_id === null
          ? null
          : parsePositiveInt(body.gate_id, "gate_id");

      updates.push(["gate_id", nextGateId]);
      changedFields.push("gate_id");
    }

    if (body.status !== undefined) {
      nextStatus = validateEnum(
        body.status,
        FLIGHT_STATUSES,
        "status"
      );
      updates.push(["status", nextStatus]);
      changedFields.push("status");
    }

    if (updates.length === 0) {
      throw badRequest(
        "At least one updatable flight field is required",
        null,
        "NO_UPDATES"
      );
    }

    const ipAddress = getClientIp(request);

    const updatedFlight = await withTransaction(async (client) => {
      const existingRes = await client.query(
        `SELECT id, airline_id, flight_number, flight_type, origin,
                destination, scheduled_time, actual_time, gate_id, status
         FROM flights
         WHERE id = $1
         FOR UPDATE`,
        [flightId]
      );

      if (existingRes.rows.length === 0) {
        throw notFound("Flight not found", "FLIGHT_NOT_FOUND");
      }

      const currentFlight = existingRes.rows[0];

      const effectiveOrigin =
        nextOrigin !== undefined
          ? nextOrigin
          : currentFlight.origin;

      const effectiveDestination =
        nextDestination !== undefined
          ? nextDestination
          : currentFlight.destination;

      if (
        effectiveOrigin.toLowerCase() ===
        effectiveDestination.toLowerCase()
      ) {
        throw badRequest(
          "origin and destination cannot be the same",
          null,
          "VALIDATION_ERROR"
        );
      }

      if (nextAirlineId !== undefined) {
        const airlineRes = await client.query(
          "SELECT id FROM airlines WHERE id = $1",
          [nextAirlineId]
        );

        if (airlineRes.rows.length === 0) {
          throw badRequest(
            "Referenced airline_id does not exist",
            null,
            "INVALID_AIRLINE"
          );
        }
      }

      if (nextGateId !== undefined && nextGateId !== null) {
        const gateIds = currentFlight.gate_id
          ? [currentFlight.gate_id, nextGateId]
          : [nextGateId];
        const gateResult = await client.query(
          `SELECT id, status
           FROM gates
           WHERE id = ANY($1::int[])
           ORDER BY id ASC
           FOR UPDATE`,
          [gateIds]
        );
        const targetGate = gateResult.rows.find(
          (gate) => gate.id === nextGateId
        );

        if (!targetGate) {
          throw badRequest(
            "Referenced gate_id does not exist",
            null,
            "INVALID_GATE"
          );
        }

        if (targetGate.status === "Maintenance") {
          throw badRequest(
            "Referenced gate is currently under Maintenance",
            null,
            "GATE_IN_MAINTENANCE"
          );
        }

        const activeGateAssign = await client.query(
          `SELECT id FROM gate_assignments
           WHERE gate_id = $1
             AND status = 'Active'
             AND flight_id <> $2
           LIMIT 1`,
          [nextGateId, flightId]
        );

        if (activeGateAssign.rows.length > 0) {
          throw conflict(
            "Referenced gate already has an active assignment for another flight",
            null,
            "GATE_OCCUPIED"
          );
        }
      }

      if (
        nextFlightNumber !== undefined ||
        nextScheduledTime !== undefined
      ) {
        const effectiveFlightNumber =
          nextFlightNumber !== undefined
            ? nextFlightNumber
            : currentFlight.flight_number.toUpperCase();

        const effectiveScheduledTime =
          nextScheduledTime !== undefined
            ? nextScheduledTime
            : currentFlight.scheduled_time;

        const duplicate = await client.query(
          `SELECT id FROM flights
           WHERE UPPER(flight_number) = $1
             AND scheduled_time = $2
             AND id <> $3`,
          [
            effectiveFlightNumber,
            effectiveScheduledTime,
            flightId,
          ]
        );

        if (duplicate.rows.length > 0) {
          throw conflict(
            "A flight with this flight_number and scheduled_time already exists",
            null,
            "FLIGHT_EXISTS"
          );
        }
      }

      const { setClause, values, nextIndex } =
        buildUpdateSet(updates);

      values.push(flightId);

      await client.query(
        `UPDATE flights SET ${setClause} WHERE id = $${nextIndex}`,
        values
      );

      if (
        nextGateId !== undefined &&
        nextGateId !== currentFlight.gate_id
      ) {
        const assignmentResult = await client.query(
          `SELECT id, gate_id
           FROM gate_assignments
           WHERE flight_id = $1
             AND status = 'Active'
           FOR UPDATE`,
          [flightId]
        );
        const activeAssignment = assignmentResult.rows[0] || null;

        if (nextGateId === null) {
          if (activeAssignment) {
            await client.query(
              `UPDATE gate_assignments
               SET status = 'Released',
                   released_at = CURRENT_TIMESTAMP
               WHERE id = $1`,
              [activeAssignment.id]
            );
          }

          if (currentFlight.gate_id) {
            const otherActive = await client.query(
              `SELECT id
               FROM gate_assignments
               WHERE gate_id = $1
                 AND status = 'Active'
                 AND id <> $2
               LIMIT 1`,
              [currentFlight.gate_id, activeAssignment?.id ?? 0]
            );

            if (otherActive.rows.length === 0) {
              await client.query(
                `UPDATE gates SET status = 'Available'
                 WHERE id = $1 AND status = 'Occupied'`,
                [currentFlight.gate_id]
              );
            }
          }
        } else {
          if (activeAssignment) {
            await client.query(
              `UPDATE gate_assignments
               SET status = 'Changed',
                   released_at = CURRENT_TIMESTAMP
               WHERE id = $1`,
              [activeAssignment.id]
            );
          }

          const newAssignment = await client.query(
            `INSERT INTO gate_assignments (
               flight_id,
               gate_id,
               assigned_by,
               status
             )
             VALUES ($1, $2, $3, 'Active')
             RETURNING id`,
            [flightId, nextGateId, user.id]
          );

          await client.query(
            "UPDATE gates SET status = 'Occupied' WHERE id = $1",
            [nextGateId]
          );

          if (currentFlight.gate_id) {
            const otherActive = await client.query(
              `SELECT id
               FROM gate_assignments
               WHERE gate_id = $1
                 AND status = 'Active'
                 AND id <> $2
               LIMIT 1`,
              [currentFlight.gate_id, activeAssignment?.id ?? 0]
            );

            if (otherActive.rows.length === 0) {
              await client.query(
                `UPDATE gates SET status = 'Available'
                 WHERE id = $1 AND status = 'Occupied'`,
                [currentFlight.gate_id]
              );
            }
          }

          await logAudit({
            userId: user.id,
            action: activeAssignment
              ? "GATE_REASSIGNED"
              : "GATE_ASSIGNED",
            entityType: "gate_assignment",
            entityId: newAssignment.rows[0].id,
            details: {
              flight_id: flightId,
              previous_gate_id: currentFlight.gate_id,
              new_gate_id: nextGateId,
              source: "flight_update",
            },
            ipAddress,
            client,
          });
        }
      }

      // Release active gate assignments when a flight finishes or is cancelled.
      if (
        nextStatus !== undefined &&
        TERMINAL_FLIGHT_STATUSES.has(nextStatus)
      ) {
        const releasedRes = await client.query(
          `UPDATE gate_assignments
           SET status = 'Released',
               released_at = CURRENT_TIMESTAMP
           WHERE flight_id = $1 AND status = 'Active'
           RETURNING gate_id`,
          [flightId]
        );

        for (const row of releasedRes.rows) {
          const otherActive = await client.query(
            `SELECT id FROM gate_assignments
             WHERE gate_id = $1 AND status = 'Active'
             LIMIT 1`,
            [row.gate_id]
          );

          if (otherActive.rows.length === 0) {
            await client.query(
              `UPDATE gates
               SET status = 'Available'
               WHERE id = $1 AND status = 'Occupied'`,
              [row.gate_id]
            );
          }
        }
      }

      const fullRes = await client.query(
        `${FLIGHT_SELECT} WHERE f.id = $1`,
        [flightId]
      );

      const flight = fullRes.rows[0];

      await logAudit({
        userId: user.id,
        action: "FLIGHT_UPDATED",
        entityType: "flight",
        entityId: flightId,
        details: {
          changed_fields: changedFields,
          previous_status: currentFlight.status,
          updated_status: flight.status,
        },
        ipAddress,
        client,
      });

      return flight;
    });

    return apiSuccess({
      message: "Flight updated successfully",
      flight: updatedFlight,
    });
  } catch (error) {
    return handleApiError(error, "Update flight error");
  }
}
