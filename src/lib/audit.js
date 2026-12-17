/**
 * Audit logging utility for recording security and operational actions in `audit_logs`.
 */

import pool from "@/lib/db";

/**
 * Extract the client IP address from request headers safely.
 */
export function getClientIp(request) {
  if (!request || !request.headers) return null;

  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0].trim();
    if (firstIp) return firstIp.slice(0, 45);
  }

  const realIp = request.headers.get("x-real-ip");
  if (realIp) {
    return realIp.trim().slice(0, 45);
  }

  return "127.0.0.1";
}

/**
 * Record an entry in the `audit_logs` table using parameterized SQL.
 * Accepts an optional `client` for participation in an active DB transaction.
 */
export async function logAudit({
  userId = null,
  action,
  entityType,
  entityId = null,
  details = null,
  ipAddress = null,
  client = null,
}) {
  if (!action || !entityType) {
    return null;
  }

  const db = client || pool;
  const serializedDetails =
    details === null || details === undefined
      ? null
      : typeof details === "string"
        ? details
        : JSON.stringify(details);

  try {
    const result = await db.query(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, created_at`,
      [
        userId,
        String(action).slice(0, 100),
        String(entityType).slice(0, 50),
        entityId !== null && entityId !== undefined ? Number(entityId) : null,
        serializedDetails,
        ipAddress ? String(ipAddress).slice(0, 45) : null,
      ]
    );
    return result.rows[0] || null;
  } catch (error) {
    console.error("Failed to write audit log:", error);
    throw error;
  }
}
