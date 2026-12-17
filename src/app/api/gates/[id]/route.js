import { buildUpdateSet, withTransaction } from "@/lib/db";
import { authenticateRequest } from "@/lib/auth";
import { getClientIp, logAudit } from "@/lib/audit";
import { GATE_STATUSES } from "@/lib/constants";
import {
  apiSuccess,
  badRequest,
  conflict,
  forbidden,
  handleApiError,
  notFound,
  parseJsonBody,
} from "@/lib/errors";
import { hasPermission, PERMISSIONS, requirePermission } from "@/lib/rbac";
import {
  parsePositiveInt,
  validateCode,
  validateEnum,
} from "@/lib/validation";

export async function PATCH(request, { params }) {
  try {
    const user = await authenticateRequest(request);

    const canManageGates = hasPermission(user.role_name, PERMISSIONS.GATES_MANAGE);
    const canUpdateGateStatus = hasPermission(
      user.role_name,
      PERMISSIONS.GATES_UPDATE_STATUS
    );

    if (!canManageGates && !canUpdateGateStatus) {
      throw forbidden(
        `Role '${user.role_name || "Unknown"}' is not authorized to update gates`
      );
    }

    const { id } = await params;
    const gateId = parsePositiveInt(id, "id");

    const body = await parseJsonBody(request);
    const unknownFields = Object.keys(body).filter(
      (field) =>
        !["terminal_id", "gate_number", "status"].includes(field)
    );

    if (unknownFields.length > 0) {
      throw badRequest(
        `Unsupported fields: ${unknownFields.join(", ")}`,
        null,
        "VALIDATION_ERROR"
      );
    }

    const hasTerminalUpdate = body.terminal_id !== undefined;
    const hasGateNumberUpdate = body.gate_number !== undefined;
    const hasStatusUpdate = body.status !== undefined;

    if (hasTerminalUpdate || hasGateNumberUpdate) {
      requirePermission(user, PERMISSIONS.GATES_MANAGE);
    }

    if (hasStatusUpdate) {
      requirePermission(user, PERMISSIONS.GATES_UPDATE_STATUS);
    }

    const updates = [];
    const changedFields = [];

    let nextTerminalId;
    let nextGateNumber;
    let nextStatus;

    if (hasTerminalUpdate) {
      nextTerminalId = parsePositiveInt(body.terminal_id, "terminal_id");
      updates.push(["terminal_id", nextTerminalId]);
      changedFields.push("terminal_id");
    }

    if (hasGateNumberUpdate) {
      nextGateNumber = validateCode(body.gate_number, "gate_number", {
        minLength: 1,
        maxLength: 20,
      });
      updates.push(["gate_number", nextGateNumber]);
      changedFields.push("gate_number");
    }

    if (hasStatusUpdate) {
      nextStatus = validateEnum(body.status, GATE_STATUSES, "status");
      updates.push(["status", nextStatus]);
      changedFields.push("status");
    }

    if (updates.length === 0) {
      throw badRequest(
        "At least one updatable field (terminal_id, gate_number, status) is required",
        null,
        "NO_UPDATES"
      );
    }

    const ipAddress = getClientIp(request);

    const updatedGate = await withTransaction(async (client) => {
      const existingResult = await client.query(
        `SELECT g.id, g.terminal_id, g.gate_number, g.status, g.created_at,
                t.terminal_name, t.terminal_code
         FROM gates g
         LEFT JOIN terminals t ON g.terminal_id = t.id
         WHERE g.id = $1
         FOR UPDATE OF g`,
        [gateId]
      );

      if (existingResult.rows.length === 0) {
        throw notFound("Gate not found", "GATE_NOT_FOUND");
      }

      const currentGate = existingResult.rows[0];

      if (
        hasStatusUpdate &&
        nextStatus !== currentGate.status
      ) {
        const activeAssignment = await client.query(
          `SELECT id
           FROM gate_assignments
           WHERE gate_id = $1
             AND status = 'Active'
           LIMIT 1`,
          [gateId]
        );

        if (
          activeAssignment.rows.length > 0 &&
          nextStatus !== "Occupied"
        ) {
          throw conflict(
            "Cannot change gate status while an active assignment exists",
            null,
            "GATE_ASSIGNMENT_ACTIVE"
          );
        }
      }

      let finalTerminalName = currentGate.terminal_name;
      let finalTerminalCode = currentGate.terminal_code;

      const effectiveTerminalId =
        nextTerminalId !== undefined ? nextTerminalId : currentGate.terminal_id;
      const effectiveGateNumber =
        nextGateNumber !== undefined
          ? nextGateNumber
          : currentGate.gate_number.toUpperCase();

      if (nextTerminalId !== undefined) {
        const terminalResult = await client.query(
          "SELECT id, terminal_name, terminal_code FROM terminals WHERE id = $1",
          [nextTerminalId]
        );
        if (terminalResult.rows.length === 0) {
          throw badRequest(
            "Referenced terminal_id does not exist",
            null,
            "INVALID_TERMINAL"
          );
        }
        finalTerminalName = terminalResult.rows[0].terminal_name;
        finalTerminalCode = terminalResult.rows[0].terminal_code;
      }

      if (
        (hasTerminalUpdate || hasGateNumberUpdate) &&
        effectiveTerminalId !== null
      ) {
        const duplicate = await client.query(
          `SELECT id FROM gates
           WHERE terminal_id = $1 AND UPPER(gate_number) = $2 AND id <> $3`,
          [effectiveTerminalId, effectiveGateNumber, gateId]
        );
        if (duplicate.rows.length > 0) {
          throw conflict(
            "Gate number already exists in this terminal",
            null,
            "GATE_EXISTS"
          );
        }
      }

      const { setClause, values, nextIndex } = buildUpdateSet(updates);
      values.push(gateId);

      const updateResult = await client.query(
        `UPDATE gates
         SET ${setClause}
         WHERE id = $${nextIndex}
         RETURNING id, terminal_id, gate_number, status, created_at`,
        values
      );

      const gate = {
        ...updateResult.rows[0],
        terminal_name: finalTerminalName,
        terminal_code: finalTerminalCode,
      };

      const isStatusOnly =
        changedFields.length === 1 && changedFields[0] === "status";

      const previousSnapshot = {};
      const updatedSnapshot = {};
      if (hasTerminalUpdate) {
        previousSnapshot.terminal_id = currentGate.terminal_id;
        updatedSnapshot.terminal_id = gate.terminal_id;
      }
      if (hasGateNumberUpdate) {
        previousSnapshot.gate_number = currentGate.gate_number;
        updatedSnapshot.gate_number = gate.gate_number;
      }
      if (hasStatusUpdate) {
        previousSnapshot.status = currentGate.status;
        updatedSnapshot.status = gate.status;
      }

      await logAudit({
        userId: user.id,
        action: isStatusOnly ? "GATE_STATUS_UPDATED" : "GATE_UPDATED",
        entityType: "gate",
        entityId: gateId,
        details: {
          changed_fields: changedFields,
          previous: previousSnapshot,
          updated: updatedSnapshot,
        },
        ipAddress,
        client,
      });

      return gate;
    });

    return apiSuccess({
      message: "Gate updated successfully",
      gate: updatedGate,
    });
  } catch (error) {
    return handleApiError(error, "Update gate error");
  }
}
