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
      permission: PERMISSIONS.TERMINALS_MANAGE,
    });

    const { id } = await params;
    const terminalId = parsePositiveInt(id, "id");

    const body = await parseJsonBody(request);
    const updates = [];
    const changedFields = [];

    let nextName;
    let nextCode;

    if (body.terminal_name !== undefined) {
      nextName = validateString(body.terminal_name, "terminal_name", {
        minLength: 2,
        maxLength: 100,
      });
      updates.push(["terminal_name", nextName]);
      changedFields.push("terminal_name");
    }

    if (body.terminal_code !== undefined) {
      nextCode = validateCode(body.terminal_code, "terminal_code", {
        minLength: 1,
        maxLength: 20,
      });
      updates.push(["terminal_code", nextCode]);
      changedFields.push("terminal_code");
    }

    if (updates.length === 0) {
      throw badRequest(
        "At least one updatable field (terminal_name, terminal_code) is required",
        null,
        "NO_UPDATES"
      );
    }

    const ipAddress = getClientIp(request);

    const updatedTerminal = await withTransaction(async (client) => {
      const existingResult = await client.query(
        `SELECT id, terminal_name, terminal_code, created_at
         FROM terminals
         WHERE id = $1
         FOR UPDATE`,
        [terminalId]
      );

      if (existingResult.rows.length === 0) {
        throw notFound("Terminal not found", "TERMINAL_NOT_FOUND");
      }

      const currentTerminal = existingResult.rows[0];

      if (nextCode !== undefined && nextCode !== currentTerminal.terminal_code.toUpperCase()) {
        const duplicate = await client.query(
          "SELECT id FROM terminals WHERE UPPER(terminal_code) = $1 AND id <> $2",
          [nextCode, terminalId]
        );
        if (duplicate.rows.length > 0) {
          throw conflict(
            "A terminal with this code already exists",
            null,
            "TERMINAL_CODE_EXISTS"
          );
        }
      }

      const { setClause, values, nextIndex } = buildUpdateSet(updates);
      values.push(terminalId);

      const updateResult = await client.query(
        `UPDATE terminals
         SET ${setClause}
         WHERE id = $${nextIndex}
         RETURNING id, terminal_name, terminal_code, created_at`,
        values
      );

      const terminal = updateResult.rows[0];

      await logAudit({
        userId: user.id,
        action: "TERMINAL_UPDATED",
        entityType: "terminal",
        entityId: terminalId,
        details: {
          changed_fields: changedFields,
          previous: {
            terminal_name: currentTerminal.terminal_name,
            terminal_code: currentTerminal.terminal_code,
          },
          updated: {
            terminal_name: terminal.terminal_name,
            terminal_code: terminal.terminal_code,
          },
        },
        ipAddress,
        client,
      });

      return terminal;
    });

    return apiSuccess({
      message: "Terminal updated successfully",
      terminal: updatedTerminal,
    });
  } catch (error) {
    return handleApiError(error, "Update terminal error");
  }
}
