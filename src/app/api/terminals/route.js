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
      permission: PERMISSIONS.TERMINALS_VIEW,
    });

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || "";

    const params = [];
    let whereClause = "";

    if (search) {
      params.push(`%${search}%`);
      whereClause = `WHERE t.terminal_name ILIKE $1 OR t.terminal_code ILIKE $1`;
    }

    const result = await pool.query(
      `SELECT t.id, t.terminal_name, t.terminal_code, t.created_at,
              COUNT(g.id)::int AS gate_count
       FROM terminals t
       LEFT JOIN gates g ON g.terminal_id = t.id
       ${whereClause}
       GROUP BY t.id
       ORDER BY t.id ASC`,
      params
    );

    return apiSuccess({ terminals: result.rows });
  } catch (error) {
    return handleApiError(error, "List terminals error");
  }
}

export async function POST(request) {
  try {
    const user = await requireAuth(request, {
      permission: PERMISSIONS.TERMINALS_MANAGE,
    });

    const body = await parseJsonBody(request);
    requireFields(body, ["terminal_name", "terminal_code"]);

    const terminalName = validateString(body.terminal_name, "terminal_name", {
      minLength: 2,
      maxLength: 100,
    });
    const terminalCode = validateCode(body.terminal_code, "terminal_code", {
      minLength: 1,
      maxLength: 20,
    });

    const ipAddress = getClientIp(request);

    const createdTerminal = await withTransaction(async (client) => {
      const existing = await client.query(
        "SELECT id FROM terminals WHERE UPPER(terminal_code) = $1",
        [terminalCode]
      );
      if (existing.rows.length > 0) {
        throw conflict(
          "A terminal with this code already exists",
          null,
          "TERMINAL_CODE_EXISTS"
        );
      }

      const insertResult = await client.query(
        `INSERT INTO terminals (terminal_name, terminal_code)
         VALUES ($1, $2)
         RETURNING id, terminal_name, terminal_code, created_at`,
        [terminalName, terminalCode]
      );

      const terminal = insertResult.rows[0];

      await logAudit({
        userId: user.id,
        action: "TERMINAL_CREATED",
        entityType: "terminal",
        entityId: terminal.id,
        details: {
          terminal_name: terminal.terminal_name,
          terminal_code: terminal.terminal_code,
        },
        ipAddress,
        client,
      });

      return terminal;
    });

    return apiSuccess(
      {
        message: "Terminal created successfully",
        terminal: createdTerminal,
      },
      201
    );
  } catch (error) {
    return handleApiError(error, "Create terminal error");
  }
}
