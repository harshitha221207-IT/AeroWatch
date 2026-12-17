import pool, { withTransaction } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { getClientIp, logAudit } from "@/lib/audit";
import { EQUIPMENT_STATUSES } from "@/lib/constants";
import {
  apiSuccess,
  badRequest,
  conflict,
  handleApiError,
  parseJsonBody,
} from "@/lib/errors";
import { PERMISSIONS, ROLES } from "@/lib/rbac";
import {
  parsePositiveInt,
  requireFields,
  validateCode,
  validateEnum,
  validateString,
  validateTimestamp,
} from "@/lib/validation";

const EQUIPMENT_SELECT = `
  SELECT e.id, e.equipment_name, e.equipment_code, e.terminal_id,
         t.terminal_name, t.terminal_code,
         e.equipment_type, e.status, e.last_maintenance, e.created_at
  FROM equipment e
  LEFT JOIN terminals t ON e.terminal_id = t.id
`;

export async function GET(request) {
  try {
    const user = await requireAuth(request, {
      permission: PERMISSIONS.EQUIPMENT_VIEW,
    });

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || "";
    const statusParam = searchParams.get("status");
    const terminalIdParam = searchParams.get("terminal_id");
    const equipmentTypeParam = searchParams.get("equipment_type")?.trim() || "";

    const conditions = [];
    const params = [];

    if (user.role_name === ROLES.MAINTENANCE_TEAM) {
      params.push(user.id);
      conditions.push(
        `EXISTS (
          SELECT 1
          FROM incidents i
          WHERE i.equipment_id = e.id
            AND i.assigned_to = $${params.length}
        )`
      );
    }

    if (search) {
      params.push(`%${search}%`);
      conditions.push(
        `(e.equipment_name ILIKE $${params.length}
          OR e.equipment_code ILIKE $${params.length}
          OR e.equipment_type ILIKE $${params.length}
          OR t.terminal_name ILIKE $${params.length}
          OR t.terminal_code ILIKE $${params.length})`
      );
    }

    if (statusParam !== null && statusParam !== "") {
      params.push(validateEnum(statusParam, EQUIPMENT_STATUSES, "status"));
      conditions.push(`e.status = $${params.length}`);
    }

    if (terminalIdParam !== null && terminalIdParam !== "") {
      params.push(parsePositiveInt(terminalIdParam, "terminal_id"));
      conditions.push(`e.terminal_id = $${params.length}`);
    }

    if (equipmentTypeParam) {
      params.push(equipmentTypeParam);
      conditions.push(`LOWER(e.equipment_type) = LOWER($${params.length})`);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const result = await pool.query(
      `${EQUIPMENT_SELECT}
       ${whereClause}
       ORDER BY e.id ASC`,
      params
    );

    return apiSuccess({ equipment: result.rows });
  } catch (error) {
    return handleApiError(error, "List equipment error");
  }
}

export async function POST(request) {
  try {
    const user = await requireAuth(request, {
      permission: PERMISSIONS.EQUIPMENT_CREATE,
    });

    const body = await parseJsonBody(request);
    requireFields(body, [
      "equipment_name",
      "equipment_code",
      "terminal_id",
      "equipment_type",
    ]);

    const equipmentName = validateString(body.equipment_name, "equipment_name", {
      minLength: 2,
      maxLength: 100,
    });
    const equipmentCode = validateCode(body.equipment_code, "equipment_code", {
      minLength: 2,
      maxLength: 30,
    });
    const terminalId = parsePositiveInt(body.terminal_id, "terminal_id");
    const equipmentType = validateString(body.equipment_type, "equipment_type", {
      minLength: 2,
      maxLength: 50,
    });
    const status =
      body.status === undefined
        ? "Operational"
        : validateEnum(body.status, EQUIPMENT_STATUSES, "status");
    const lastMaintenance =
      body.last_maintenance === undefined || body.last_maintenance === null
        ? null
        : validateTimestamp(body.last_maintenance, "last_maintenance");

    const ipAddress = getClientIp(request);

    const createdEquipment = await withTransaction(async (client) => {
      const terminalRes = await client.query(
        "SELECT id, terminal_name, terminal_code FROM terminals WHERE id = $1",
        [terminalId]
      );
      if (terminalRes.rows.length === 0) {
        throw badRequest(
          "Referenced terminal_id does not exist",
          null,
          "INVALID_TERMINAL"
        );
      }

      const duplicate = await client.query(
        "SELECT id FROM equipment WHERE UPPER(equipment_code) = $1",
        [equipmentCode]
      );
      if (duplicate.rows.length > 0) {
        throw conflict(
          "Equipment with this equipment_code already exists",
          null,
          "EQUIPMENT_CODE_EXISTS"
        );
      }

      const insertRes = await client.query(
        `INSERT INTO equipment (
           equipment_name, equipment_code, terminal_id,
           equipment_type, status, last_maintenance
         )
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id`,
        [
          equipmentName,
          equipmentCode,
          terminalId,
          equipmentType,
          status,
          lastMaintenance,
        ]
      );

      const equipmentId = insertRes.rows[0].id;
      const fullRes = await client.query(`${EQUIPMENT_SELECT} WHERE e.id = $1`, [
        equipmentId,
      ]);
      const equipment = fullRes.rows[0];

      await logAudit({
        userId: user.id,
        action: "EQUIPMENT_CREATED",
        entityType: "equipment",
        entityId: equipment.id,
        details: {
          equipment_name: equipment.equipment_name,
          equipment_code: equipment.equipment_code,
          terminal_id: equipment.terminal_id,
          equipment_type: equipment.equipment_type,
          status: equipment.status,
        },
        ipAddress,
        client,
      });

      return equipment;
    });

    return apiSuccess(
      {
        message: "Equipment created successfully",
        equipment: createdEquipment,
      },
      201
    );
  } catch (error) {
    return handleApiError(error, "Create equipment error");
  }
}
