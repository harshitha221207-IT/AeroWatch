import { buildUpdateSet, withTransaction } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { getClientIp, logAudit } from "@/lib/audit";
import {
  apiSuccess,
  badRequest,
  conflict,
  handleApiError,
  notFound,
  parseJsonBody,
} from "@/lib/errors";
import { PERMISSIONS } from "@/lib/rbac";
import {
  parsePositiveInt,
  validateCode,
  validateString,
} from "@/lib/validation";

export async function PATCH(request, { params }) {
  try {
    const user = await requireAuth(request, {
      permission: PERMISSIONS.AIRLINES_MANAGE,
    });

    const { id } = await params;
    const airlineId = parsePositiveInt(id, "id");

    const body = await parseJsonBody(request);
    const updates = [];
    const changedFields = [];

    let nextName;
    let nextCode;

    if (body.airline_name !== undefined) {
      nextName = validateString(body.airline_name, "airline_name", {
        minLength: 2,
        maxLength: 100,
      });
      updates.push(["airline_name", nextName]);
      changedFields.push("airline_name");
    }

    if (body.airline_code !== undefined) {
      nextCode = validateCode(body.airline_code, "airline_code", {
        minLength: 1,
        maxLength: 10,
      });
      updates.push(["airline_code", nextCode]);
      changedFields.push("airline_code");
    }

    if (updates.length === 0) {
      throw badRequest(
        "At least one updatable field (airline_name, airline_code) is required",
        null,
        "NO_UPDATES"
      );
    }

    const ipAddress = getClientIp(request);

    const updatedAirline = await withTransaction(async (client) => {
      const existingResult = await client.query(
        `SELECT id, airline_name, airline_code, created_at
         FROM airlines
         WHERE id = $1
         FOR UPDATE`,
        [airlineId]
      );

      if (existingResult.rows.length === 0) {
        throw notFound("Airline not found", "AIRLINE_NOT_FOUND");
      }

      const currentAirline = existingResult.rows[0];

      if (nextCode !== undefined && nextCode !== currentAirline.airline_code.toUpperCase()) {
        const duplicate = await client.query(
          "SELECT id FROM airlines WHERE UPPER(airline_code) = $1 AND id <> $2",
          [nextCode, airlineId]
        );
        if (duplicate.rows.length > 0) {
          throw conflict(
            "An airline with this code already exists",
            null,
            "AIRLINE_CODE_EXISTS"
          );
        }
      }

      const { setClause, values, nextIndex } = buildUpdateSet(updates);
      values.push(airlineId);

      const updateResult = await client.query(
        `UPDATE airlines
         SET ${setClause}
         WHERE id = $${nextIndex}
         RETURNING id, airline_name, airline_code, created_at`,
        values
      );

      const airline = updateResult.rows[0];

      await logAudit({
        userId: user.id,
        action: "AIRLINE_UPDATED",
        entityType: "airline",
        entityId: airlineId,
        details: {
          changed_fields: changedFields,
          previous: {
            airline_name: currentAirline.airline_name,
            airline_code: currentAirline.airline_code,
          },
          updated: {
            airline_name: airline.airline_name,
            airline_code: airline.airline_code,
          },
        },
        ipAddress,
        client,
      });

      return airline;
    });

    return apiSuccess({
      message: "Airline updated successfully",
      airline: updatedAirline,
    });
  } catch (error) {
    return handleApiError(error, "Update airline error");
  }
}
