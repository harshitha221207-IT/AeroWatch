import pool, { withTransaction } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { getClientIp, logAudit } from "@/lib/audit";
import {
  apiSuccess,
  conflict,
  handleApiError,
  parseJsonBody,
} from "@/lib/errors";
import { PERMISSIONS } from "@/lib/rbac";
import {
  requireFields,
  validateCode,
  validateString,
} from "@/lib/validation";

export async function GET(request) {
  try {
    await requireAuth(request, {
      permission: PERMISSIONS.AIRLINES_VIEW,
    });

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || "";

    const params = [];
    let whereClause = "";

    if (search) {
      params.push(`%${search}%`);
      whereClause = `WHERE airline_name ILIKE $1 OR airline_code ILIKE $1`;
    }

    const result = await pool.query(
      `SELECT id, airline_name, airline_code, created_at
       FROM airlines
       ${whereClause}
       ORDER BY id ASC`,
      params
    );

    return apiSuccess({ airlines: result.rows });
  } catch (error) {
    return handleApiError(error, "List airlines error");
  }
}

export async function POST(request) {
  try {
    const user = await requireAuth(request, {
      permission: PERMISSIONS.AIRLINES_MANAGE,
    });

    const body = await parseJsonBody(request);
    requireFields(body, ["airline_name", "airline_code"]);

    const airlineName = validateString(body.airline_name, "airline_name", {
      minLength: 2,
      maxLength: 100,
    });
    const airlineCode = validateCode(body.airline_code, "airline_code", {
      minLength: 1,
      maxLength: 10,
    });

    const ipAddress = getClientIp(request);

    const createdAirline = await withTransaction(async (client) => {
      const existing = await client.query(
        "SELECT id FROM airlines WHERE UPPER(airline_code) = $1",
        [airlineCode]
      );
      if (existing.rows.length > 0) {
        throw conflict(
          "An airline with this code already exists",
          null,
          "AIRLINE_CODE_EXISTS"
        );
      }

      const insertResult = await client.query(
        `INSERT INTO airlines (airline_name, airline_code)
         VALUES ($1, $2)
         RETURNING id, airline_name, airline_code, created_at`,
        [airlineName, airlineCode]
      );

      const airline = insertResult.rows[0];

      await logAudit({
        userId: user.id,
        action: "AIRLINE_CREATED",
        entityType: "airline",
        entityId: airline.id,
        details: {
          airline_name: airline.airline_name,
          airline_code: airline.airline_code,
        },
        ipAddress,
        client,
      });

      return airline;
    });

    return apiSuccess(
      {
        message: "Airline created successfully",
        airline: createdAirline,
      },
      201
    );
  } catch (error) {
    return handleApiError(error, "Create airline error");
  }
}
