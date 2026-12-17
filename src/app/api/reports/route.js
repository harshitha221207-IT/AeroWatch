
import pool from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import {
  apiSuccess,
  badRequest,
  handleApiError,
} from "@/lib/errors";
import { PERMISSIONS } from "@/lib/rbac";

function csvEscape(value) {
  let text = String(value ?? "");
  if (/^[=+\-@]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
}

function createCSV(sections) {
  const rows = [["Report Section", "Category", "Count"]];

  for (const [section, values] of Object.entries(sections)) {
    if (Array.isArray(values)) {
      for (const item of values) {
        rows.push([
          section,
          item.category,
          item.count,
        ]);
      }
    } else {
      for (const [category, count] of Object.entries(values)) {
        rows.push([section, category, count]);
      }
    }
  }

  return rows.map((row) => row.map(csvEscape).join(",")).join("\n");
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);

    const format = searchParams.get("format") || "json";
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    if (!["json", "csv"].includes(format)) {
      throw badRequest("format must be json or csv");
    }

    await requireAuth(request, {
      permission: format === "csv"
        ? PERMISSIONS.REPORTS_EXPORT
        : PERMISSIONS.REPORTS_VIEW,
    });

    if (from && Number.isNaN(Date.parse(from))) {
      throw badRequest("Invalid from date");
    }

    if (to && Number.isNaN(Date.parse(to))) {
      throw badRequest("Invalid to date");
    }

    if (from && to && new Date(from) > new Date(to)) {
      throw badRequest("from date cannot be after to date");
    }

    const conditions = [];
    const values = [];

    if (from) {
      values.push(from);
      conditions.push(`created_at >= $${values.length}::timestamp`);
    }

    if (to) {
      values.push(to);
      conditions.push(`created_at <= $${values.length}::timestamp`);
    }

    const dateFilter = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const [
      flights,
      incidents,
      equipment,
      gates,
      alerts,
      incidentSeverity,
      incidentCategories,
    ] = await Promise.all([
      pool.query(`
        SELECT status AS category, COUNT(*)::int AS count
        FROM flights
        ${dateFilter}
        GROUP BY status
        ORDER BY status
      `, values),

      pool.query(`
        SELECT status AS category, COUNT(*)::int AS count
        FROM incidents
        ${dateFilter}
        GROUP BY status
        ORDER BY status
      `, values),

      pool.query(`
        SELECT status AS category, COUNT(*)::int AS count
        FROM equipment
        ${dateFilter}
        GROUP BY status
        ORDER BY status
      `, values),

      pool.query(`
        SELECT status AS category, COUNT(*)::int AS count
        FROM gates
        ${dateFilter}
        GROUP BY status
        ORDER BY status
      `, values),

      pool.query(`
        SELECT
          CASE
            WHEN is_read = TRUE THEN 'Acknowledged'
            ELSE 'Unread'
          END AS category,
          COUNT(*)::int AS count
        FROM alerts
        ${dateFilter}
        GROUP BY is_read
        ORDER BY is_read
      `, values),

      pool.query(`
        SELECT severity AS category, COUNT(*)::int AS count
        FROM incidents
        ${dateFilter}
        GROUP BY severity
        ORDER BY severity
      `, values),

      pool.query(`
        SELECT category, COUNT(*)::int AS count
        FROM incidents
        ${dateFilter}
        GROUP BY category
        ORDER BY category
      `, values),
    ]);

    const report = {
      generated_at: new Date().toISOString(),
      filters: {
        from: from || null,
        to: to || null,
      },
      flights: flights.rows,
      incidents: incidents.rows,
      equipment: equipment.rows,
      gates: gates.rows,
      alerts: alerts.rows,
      incidents_by_severity: incidentSeverity.rows,
      incidents_by_category: incidentCategories.rows,
    };

    if (format === "csv") {
      const csv = createCSV({
        flights: flights.rows,
        incidents: incidents.rows,
        equipment: equipment.rows,
        gates: gates.rows,
        alerts: alerts.rows,
        incidents_by_severity: incidentSeverity.rows,
        incidents_by_category: incidentCategories.rows,
      });

      return new Response(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition":
            'attachment; filename="aerowatch-report.csv"',
        },
      });
    }

    return apiSuccess({ report });
  } catch (error) {
    return handleApiError(error, "Generate reports error");
  }
}
