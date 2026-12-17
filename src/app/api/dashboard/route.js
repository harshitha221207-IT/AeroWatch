
import pool from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { apiSuccess, handleApiError } from "@/lib/errors";
import { PERMISSIONS, ROLES } from "@/lib/rbac";

export async function GET(request) {
  try {
    const user = await requireAuth(request, {
      permission: PERMISSIONS.DASHBOARD_VIEW,
    });

    if (user.role_name === ROLES.VIEWER_AUDITOR) {
      const [incidentStats, recentIncidents] = await Promise.all([
        pool.query(`
          SELECT
            COUNT(*)::int AS total,
            COUNT(*) FILTER (WHERE status = 'Open')::int AS open,
            COUNT(*) FILTER (WHERE status = 'Assigned')::int AS assigned,
            COUNT(*) FILTER (WHERE status = 'In Progress')::int AS in_progress,
            COUNT(*) FILTER (WHERE status = 'Resolved')::int AS resolved,
            COUNT(*) FILTER (WHERE status = 'Closed')::int AS closed,
            COUNT(*) FILTER (WHERE severity = 'Critical')::int AS critical,
            COUNT(*) FILTER (WHERE severity = 'High')::int AS high
          FROM incidents
        `),
        pool.query(`
          SELECT
            i.id,
            i.title,
            i.category,
            i.severity,
            i.status,
            i.created_at,
            u.full_name AS reporter_name
          FROM incidents i
          LEFT JOIN users u ON i.reported_by = u.id
          ORDER BY i.created_at DESC NULLS LAST, i.id DESC
          LIMIT 5
        `),
      ]);

      return apiSuccess({
        dashboard: {
          incidents: incidentStats.rows[0],
          recent_incidents: recentIncidents.rows,
        },
      });
    }

    if (user.role_name === ROLES.MAINTENANCE_TEAM) {
      const [
        equipmentStats,
        incidentStats,
        alertStats,
        terminalStats,
        recentIncidents,
        recentAlerts,
      ] = await Promise.all([
        pool.query(
          `SELECT
             COUNT(*)::int AS total,
             COUNT(*) FILTER (WHERE status = 'Operational')::int AS operational,
             COUNT(*) FILTER (WHERE status = 'Under Maintenance')::int AS under_maintenance,
             COUNT(*) FILTER (WHERE status = 'Faulty')::int AS faulty,
             COUNT(*) FILTER (WHERE status = 'Inactive')::int AS inactive
           FROM equipment e
           WHERE EXISTS (
             SELECT 1
             FROM incidents i
             WHERE i.equipment_id = e.id
               AND i.assigned_to = $1
           )`,
          [user.id]
        ),
        pool.query(
          `SELECT
             COUNT(*)::int AS total,
             COUNT(*) FILTER (WHERE status = 'Open')::int AS open,
             COUNT(*) FILTER (WHERE status = 'Assigned')::int AS assigned,
             COUNT(*) FILTER (WHERE status = 'In Progress')::int AS in_progress,
             COUNT(*) FILTER (WHERE status = 'Resolved')::int AS resolved,
             COUNT(*) FILTER (WHERE status = 'Closed')::int AS closed,
             COUNT(*) FILTER (WHERE severity = 'Critical')::int AS critical,
             COUNT(*) FILTER (WHERE severity = 'High')::int AS high
           FROM incidents
           WHERE assigned_to = $1`,
          [user.id]
        ),
        pool.query(
          `SELECT
             COUNT(*)::int AS total,
             COUNT(*) FILTER (WHERE is_read = FALSE)::int AS unread,
             COUNT(*) FILTER (WHERE is_read = TRUE)::int AS acknowledged
           FROM alerts a
           WHERE EXISTS (
             SELECT 1
             FROM incidents i
             WHERE i.id = a.incident_id
               AND i.assigned_to = $1
           )`,
          [user.id]
        ),
        pool.query(`
          SELECT COUNT(*)::int AS total
          FROM terminals
        `),
        pool.query(
          `SELECT
             i.id,
             i.title,
             i.category,
             i.severity,
             i.status,
             i.created_at,
             u.full_name AS reporter_name
           FROM incidents i
           LEFT JOIN users u ON i.reported_by = u.id
           WHERE i.assigned_to = $1
           ORDER BY i.created_at DESC NULLS LAST, i.id DESC
           LIMIT 5`,
          [user.id]
        ),
        pool.query(
          `SELECT
             a.id,
             a.title,
             a.alert_type,
             a.severity,
             a.is_read,
             a.created_at
           FROM alerts a
           WHERE EXISTS (
             SELECT 1
             FROM incidents i
             WHERE i.id = a.incident_id
               AND i.assigned_to = $1
           )
           ORDER BY a.created_at DESC NULLS LAST, a.id DESC
           LIMIT 5`,
          [user.id]
        ),
      ]);

      return apiSuccess({
        dashboard: {
          equipment: equipmentStats.rows[0],
          incidents: incidentStats.rows[0],
          alerts: alertStats.rows[0],
          terminals: terminalStats.rows[0],
          recent_incidents: recentIncidents.rows,
          recent_alerts: recentAlerts.rows,
        },
      });
    }

    const [
      flightStats,
      gateStats,
      equipmentStats,
      incidentStats,
      alertStats,
      terminalStats,
      recentIncidents,
      recentAlerts,
    ] = await Promise.all([
      pool.query(`
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE status = 'Scheduled')::int AS scheduled,
          COUNT(*) FILTER (WHERE status = 'Boarding')::int AS boarding,
          COUNT(*) FILTER (WHERE status = 'Delayed')::int AS delayed,
          COUNT(*) FILTER (WHERE status = 'Departed')::int AS departed,
          COUNT(*) FILTER (WHERE status = 'Arrived')::int AS arrived,
          COUNT(*) FILTER (WHERE status = 'Cancelled')::int AS cancelled
        FROM flights
      `),

      pool.query(`
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE status = 'Available')::int AS available,
          COUNT(*) FILTER (WHERE status = 'Occupied')::int AS occupied,
          COUNT(*) FILTER (WHERE status = 'Maintenance')::int AS maintenance
        FROM gates
      `),

      pool.query(`
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE status = 'Operational')::int AS operational,
          COUNT(*) FILTER (WHERE status = 'Under Maintenance')::int AS under_maintenance,
          COUNT(*) FILTER (WHERE status = 'Faulty')::int AS faulty,
          COUNT(*) FILTER (WHERE status = 'Inactive')::int AS inactive
        FROM equipment
      `),

      pool.query(`
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE status = 'Open')::int AS open,
          COUNT(*) FILTER (WHERE status = 'Assigned')::int AS assigned,
          COUNT(*) FILTER (WHERE status = 'In Progress')::int AS in_progress,
          COUNT(*) FILTER (WHERE status = 'Resolved')::int AS resolved,
          COUNT(*) FILTER (WHERE status = 'Closed')::int AS closed,
          COUNT(*) FILTER (WHERE severity = 'Critical')::int AS critical,
          COUNT(*) FILTER (WHERE severity = 'High')::int AS high
        FROM incidents
      `),

      pool.query(`
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE is_read = FALSE)::int AS unread,
          COUNT(*) FILTER (WHERE is_read = TRUE)::int AS acknowledged
        FROM alerts
      `),

      pool.query(`
        SELECT COUNT(*)::int AS total
        FROM terminals
      `),

      pool.query(`
        SELECT
          i.id,
          i.title,
          i.category,
          i.severity,
          i.status,
          i.created_at,
          u.full_name AS reporter_name
        FROM incidents i
        LEFT JOIN users u ON i.reported_by = u.id
        ORDER BY i.created_at DESC NULLS LAST, i.id DESC
        LIMIT 5
      `),

      pool.query(`
        SELECT
          a.id,
          a.title,
          a.alert_type,
          a.severity,
          a.is_read,
          a.created_at
        FROM alerts a
        ORDER BY a.created_at DESC NULLS LAST, a.id DESC
        LIMIT 5
      `),
    ]);

    return apiSuccess({
      dashboard: {
        flights: flightStats.rows[0],
        gates: gateStats.rows[0],
        equipment: equipmentStats.rows[0],
        incidents: incidentStats.rows[0],
        alerts: alertStats.rows[0],
        terminals: terminalStats.rows[0],
        recent_incidents: recentIncidents.rows,
        recent_alerts: recentAlerts.rows,
      },
    });
  } catch (error) {
    return handleApiError(error, "Get dashboard error");
  }
}
