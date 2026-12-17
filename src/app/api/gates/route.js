import pool, { withTransaction } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { getClientIp, logAudit } from "@/lib/audit";
import { GATE_STATUSES } from "@/lib/constants";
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
} from "@/lib/validation";

export async function GET(request) {
  try {
    await requireAuth(request, {
      permission: PERMISSIONS.GATES_VIEW,
    });

    const { searchParams } = new URL(request.url);
    const terminalIdParam = searchParams.get("terminal_id");
    const statusParam = searchParams.get("status");
    const search = searchParams.get("search")?.trim() || "";

    const conditions = [];
    const params = [];

    if (terminalIdParam !== null && terminalIdParam !== "") {
      const terminalId = parsePositiveInt(terminalIdParam, "terminal_id");
      params.push(terminalId);
      conditions.push(`g.terminal_id = $${params.length}`);
    }

    if (statusParam !== null && statusParam !== "") {
      const status = validateEnum(statusParam, GATE_STATUSES, "status");
      params.push(status);
      conditions.push(`g.status = $${params.length}`);
    }

    if (search) {
      params.push(`%${search}%`);
      conditions.push(
        `(g.gate_number ILIKE $${params.length} OR t.terminal_name ILIKE $${params.length} OR t.terminal_code ILIKE $${params.length})`
      );
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const result = await pool.query(
      `SELECT g.id, g.terminal_id, t.terminal_name, t.terminal_code,
              g.gate_number, g.status, g.created_at
       FROM gates g
       LEFT JOIN terminals t ON g.terminal_id = t.id
       ${whereClause}
       ORDER BY g.terminal_id ASC NULLS LAST, g.gate_number ASC`,
      params
    );

    return apiSuccess({ gates: result.rows });
  } catch (error) {
    return handleApiError(error, "List gates error");
  }
}

export async function POST(request) {
  try {
    const user = await requireAuth(request, {
      permission: PERMISSIONS.GATES_MANAGE,
    });

    const body = await parseJsonBody(request);
    requireFields(body, ["terminal_id", "gate_number"]);

    const terminalId = parsePositiveInt(body.terminal_id, "terminal_id");
    const gateNumber = validateCode(body.gate_number, "gate_number", {
      minLength: 1,
      maxLength: 20,
    });
    const status =
      body.status === undefined
        ? "Available"
        : validateEnum(body.status, GATE_STATUSES, "status");

    const ipAddress = getClientIp(request);

    const createdGate = await withTransaction(async (client) => {
      const terminalResult = await client.query(
        "SELECT id, terminal_name, terminal_code FROM terminals WHERE id = $1",
        [terminalId]
      );
      if (terminalResult.rows.length === 0) {
        throw badRequest(
          "Referenced terminal_id does not exist",
          null,
          "INVALID_TERMINAL"
        );
      }
      const terminal = terminalResult.rows[0];

      const existing = await client.query(
        `SELECT id FROM gates
         WHERE terminal_id = $1 AND UPPER(gate_number) = $2`,
        [terminalId, gateNumber]
      );
      if (existing.rows.length > 0) {
        throw conflict(
          "Gate number already exists in this terminal",
          null,
          "GATE_EXISTS"
        );
      }

      const insertResult = await client.query(
        `INSERT INTO gates (terminal_id, gate_number, status)
         VALUES ($1, $2, $3)
         RETURNING id, terminal_id, gate_number, status, created_at`,
        [terminalId, gateNumber, status]
      );

      const gate = {
        ...insertResult.rows[0],
        terminal_name: terminal.terminal_name,
        terminal_code: terminal.terminal_code,
      };

      await logAudit({
        userId: user.id,
        action: "GATE_CREATED",
        entityType: "gate",
        entityId: gate.id,
        details: {
          terminal_id: gate.terminal_id,
          terminal_code: gate.terminal_code,
          gate_number: gate.gate_number,
          status: gate.status,
        },
        ipAddress,
        client,
      });

      return gate;
    });

    return apiSuccess(
      {
        message: "Gate created successfully",
        gate: createdGate,
      },
      201
    );
  } catch (error) {
    return handleApiError(error, "Create gate error");
  }
}
