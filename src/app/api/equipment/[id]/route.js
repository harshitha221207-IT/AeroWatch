
import pool, { buildUpdateSet, withTransaction } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { getClientIp, logAudit } from "@/lib/audit";
import { EQUIPMENT_STATUSES } from "@/lib/constants";
import {
  apiSuccess,
  badRequest,
  conflict,
  forbidden,
  handleApiError,
  notFound,
  parseJsonBody,
} from "@/lib/errors";
import { PERMISSIONS, ROLES } from "@/lib/rbac";
import {
  parsePositiveInt,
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

export async function GET(request, { params }) {
  try {
    const user = await requireAuth(request, {
      permission: PERMISSIONS.EQUIPMENT_VIEW,
    });

    const { id } = await params;
    const equipmentId = parsePositiveInt(id, "id");

    const values = [equipmentId];
    let scopeClause = "";

    if (user.role_name === ROLES.MAINTENANCE_TEAM) {
      values.push(user.id);
      scopeClause = ` AND EXISTS (
        SELECT 1
        FROM incidents i
        WHERE i.equipment_id = e.id
          AND i.assigned_to = $2
      )`;
    }

    const result = await pool.query(
      `${EQUIPMENT_SELECT} WHERE e.id = $1${scopeClause}`,
      values
    );

    if (result.rows.length === 0) {
      throw notFound("Equipment not found", "EQUIPMENT_NOT_FOUND");
    }

    return apiSuccess({ equipment: result.rows[0] });
  } catch (error) {
    return handleApiError(error, "Get equipment error");
  }
}

export async function PATCH(request, { params }) {
  try {
    const user = await requireAuth(request, {
      permission: PERMISSIONS.EQUIPMENT_UPDATE,
    });

    const { id } = await params;
    const equipmentId = parsePositiveInt(id, "id");

    const body = await parseJsonBody(request);

    const isMaintenanceTeam = user.role_name === "Maintenance Team";

    // Maintenance Team can update only status and maintenance date.
    if (isMaintenanceTeam) {
      const allowedFields = ["status", "last_maintenance"];

      const invalidFields = Object.keys(body).filter(
        (field) => !allowedFields.includes(field)
      );

      if (invalidFields.length > 0) {
        throw forbidden(
          "Maintenance Team can only update equipment status and last maintenance date."
        );
      }
    }

    const updates = [];
    const changedFields = [];

    let nextName;
    let nextCode;
    let nextTerminalId;
    let nextType;
    let nextStatus;
    let nextLastMaintenance;

    if (body.equipment_name !== undefined) {
      nextName = validateString(body.equipment_name, "equipment_name", {
        minLength: 2,
        maxLength: 100,
      });
      updates.push(["equipment_name", nextName]);
      changedFields.push("equipment_name");
    }

    if (body.equipment_code !== undefined) {
      nextCode = validateCode(body.equipment_code, "equipment_code", {
        minLength: 2,
        maxLength: 30,
      });
      updates.push(["equipment_code", nextCode]);
      changedFields.push("equipment_code");
    }

    if (body.terminal_id !== undefined) {
      nextTerminalId = parsePositiveInt(body.terminal_id, "terminal_id");
      updates.push(["terminal_id", nextTerminalId]);
      changedFields.push("terminal_id");
    }

    if (body.equipment_type !== undefined) {
      nextType = validateString(body.equipment_type, "equipment_type", {
        minLength: 2,
        maxLength: 50,
      });
      updates.push(["equipment_type", nextType]);
      changedFields.push("equipment_type");
    }

    if (body.status !== undefined) {
      nextStatus = validateEnum(
        body.status,
        EQUIPMENT_STATUSES,
        "status"
      );
      updates.push(["status", nextStatus]);
      changedFields.push("status");
    }

    if (body.last_maintenance !== undefined) {
      nextLastMaintenance =
        body.last_maintenance === null
          ? null
          : validateTimestamp(
              body.last_maintenance,
              "last_maintenance"
            );

      updates.push(["last_maintenance", nextLastMaintenance]);
      changedFields.push("last_maintenance");
    }

    if (updates.length === 0) {
      throw badRequest(
        "At least one updatable equipment field is required",
        null,
        "NO_UPDATES"
      );
    }

    const ipAddress = getClientIp(request);

    const updatedEquipment = await withTransaction(async (client) => {
      const existingRes = await client.query(
        `SELECT id, equipment_name, equipment_code, terminal_id,
                equipment_type, status, last_maintenance
         FROM equipment
         WHERE id = $1
         FOR UPDATE`,
        [equipmentId]
      );

      if (existingRes.rows.length === 0) {
        throw notFound("Equipment not found", "EQUIPMENT_NOT_FOUND");
      }

      const currentEquipment = existingRes.rows[0];

      // Maintenance Team must have an incident assigned to them
      // that is linked to this equipment.
      if (isMaintenanceTeam) {
        const assignmentRes = await client.query(
          `SELECT id
           FROM incidents
           WHERE equipment_id = $1
             AND assigned_to = $2
           LIMIT 1`,
          [equipmentId, user.id]
        );

        if (assignmentRes.rows.length === 0) {
          throw forbidden(
            "You can only update equipment linked to incidents assigned to you."
          );
        }
      }

      if (nextTerminalId !== undefined) {
        const terminalRes = await client.query(
          "SELECT id FROM terminals WHERE id = $1",
          [nextTerminalId]
        );

        if (terminalRes.rows.length === 0) {
          throw badRequest(
            "Referenced terminal_id does not exist",
            null,
            "INVALID_TERMINAL"
          );
        }
      }

      if (
        nextCode !== undefined &&
        nextCode !== currentEquipment.equipment_code.toUpperCase()
      ) {
        const duplicate = await client.query(
          `SELECT id
           FROM equipment
           WHERE UPPER(equipment_code) = $1
             AND id <> $2`,
          [nextCode, equipmentId]
        );

        if (duplicate.rows.length > 0) {
          throw conflict(
            "Equipment with this equipment_code already exists",
            null,
            "EQUIPMENT_CODE_EXISTS"
          );
        }
      }

      const { setClause, values, nextIndex } = buildUpdateSet(updates);
      values.push(equipmentId);

      await client.query(
        `UPDATE equipment
         SET ${setClause}
         WHERE id = $${nextIndex}`,
        values
      );

      const fullRes = await client.query(
        `${EQUIPMENT_SELECT} WHERE e.id = $1`,
        [equipmentId]
      );

      const equipment = fullRes.rows[0];

      await logAudit({
        userId: user.id,
        action: "EQUIPMENT_UPDATED",
        entityType: "equipment",
        entityId: equipmentId,
        details: {
          changed_fields: changedFields,
          previous_status: currentEquipment.status,
          updated_status: equipment.status,
        },
        ipAddress,
        client,
      });

      return equipment;
    });

    return apiSuccess({
      message: "Equipment updated successfully",
      equipment: updatedEquipment,
    });
  } catch (error) {
    return handleApiError(error, "Update equipment error");
  }
}
