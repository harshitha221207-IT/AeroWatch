
import { forbidden } from "@/lib/errors";

export const ROLES = Object.freeze({
  OPERATIONS_ADMIN: "Operations Admin",
  DUTY_MANAGER: "Duty Manager",
  GATE_COORDINATOR: "Gate Coordinator",
  MAINTENANCE_TEAM: "Maintenance Team",
  VIEWER_AUDITOR: "Viewer/Auditor",
});

export const ALL_ROLES = Object.freeze(Object.values(ROLES));

export const PERMISSIONS = Object.freeze({
  DASHBOARD_VIEW: "dashboard:view",

  USERS_VIEW: "users:view",
  USERS_MANAGE: "users:manage",
  USERS_LIST_ASSIGNEES: "users:list_assignees",

  ROLES_VIEW: "roles:view",

  TERMINALS_VIEW: "terminals:view",
  TERMINALS_MANAGE: "terminals:manage",

  AIRLINES_VIEW: "airlines:view",
  AIRLINES_MANAGE: "airlines:manage",

  FLIGHTS_VIEW: "flights:view",
  FLIGHTS_CREATE: "flights:create",
  FLIGHTS_UPDATE: "flights:update",

  GATES_VIEW: "gates:view",
  GATES_MANAGE: "gates:manage",
  GATES_UPDATE_STATUS: "gates:update_status",

  GATE_ASSIGNMENTS_MANAGE: "gate_assignments:manage",

  EQUIPMENT_VIEW: "equipment:view",
  EQUIPMENT_CREATE: "equipment:create",
  EQUIPMENT_UPDATE: "equipment:update",

  INCIDENTS_VIEW: "incidents:view",
  INCIDENTS_CREATE: "incidents:create",
  INCIDENTS_ASSIGN: "incidents:assign",
  INCIDENTS_UPDATE: "incidents:update",
  INCIDENTS_ESCALATE: "incidents:escalate",
  INCIDENTS_CLOSE: "incidents:close",

  ALERTS_VIEW: "alerts:view",
  ALERTS_ACKNOWLEDGE: "alerts:acknowledge",
  ALERTS_MANAGE: "alerts:manage",

  REPORTS_VIEW: "reports:view",
  REPORTS_EXPORT: "reports:export",

  AUDIT_LOGS_VIEW: "audit_logs:view",
});

export const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.OPERATIONS_ADMIN]: Object.freeze(
    Object.values(PERMISSIONS)
  ),

  [ROLES.DUTY_MANAGER]: Object.freeze([
    PERMISSIONS.DASHBOARD_VIEW,

    PERMISSIONS.USERS_LIST_ASSIGNEES,
    PERMISSIONS.ROLES_VIEW,

    PERMISSIONS.TERMINALS_VIEW,
    PERMISSIONS.AIRLINES_VIEW,

    PERMISSIONS.FLIGHTS_VIEW,

    PERMISSIONS.GATES_VIEW,
    PERMISSIONS.GATES_UPDATE_STATUS,
    PERMISSIONS.GATE_ASSIGNMENTS_MANAGE,

    PERMISSIONS.EQUIPMENT_VIEW,

    PERMISSIONS.INCIDENTS_VIEW,
    PERMISSIONS.INCIDENTS_CREATE,
    PERMISSIONS.INCIDENTS_ASSIGN,
    PERMISSIONS.INCIDENTS_UPDATE,
    PERMISSIONS.INCIDENTS_ESCALATE,
    PERMISSIONS.INCIDENTS_CLOSE,

    PERMISSIONS.ALERTS_VIEW,
    PERMISSIONS.ALERTS_ACKNOWLEDGE,
    PERMISSIONS.ALERTS_MANAGE,

    PERMISSIONS.REPORTS_VIEW,
    PERMISSIONS.AUDIT_LOGS_VIEW,
  ]),

  [ROLES.GATE_COORDINATOR]: Object.freeze([
    PERMISSIONS.DASHBOARD_VIEW,

    PERMISSIONS.TERMINALS_VIEW,
    PERMISSIONS.AIRLINES_VIEW,

    PERMISSIONS.FLIGHTS_VIEW,
    PERMISSIONS.FLIGHTS_UPDATE,

    PERMISSIONS.GATES_VIEW,
    PERMISSIONS.GATES_UPDATE_STATUS,
    PERMISSIONS.GATE_ASSIGNMENTS_MANAGE,

    PERMISSIONS.EQUIPMENT_VIEW,

    PERMISSIONS.INCIDENTS_VIEW,
    PERMISSIONS.INCIDENTS_CREATE,

    PERMISSIONS.ALERTS_VIEW,
    PERMISSIONS.ALERTS_ACKNOWLEDGE,
  ]),

  [ROLES.MAINTENANCE_TEAM]: Object.freeze([
    PERMISSIONS.DASHBOARD_VIEW,

    PERMISSIONS.TERMINALS_VIEW,

    PERMISSIONS.EQUIPMENT_VIEW,
    PERMISSIONS.EQUIPMENT_UPDATE,

    PERMISSIONS.INCIDENTS_VIEW,
    PERMISSIONS.INCIDENTS_UPDATE,

    PERMISSIONS.ALERTS_VIEW,
    PERMISSIONS.ALERTS_ACKNOWLEDGE,
  ]),

  [ROLES.VIEWER_AUDITOR]: Object.freeze([
    PERMISSIONS.DASHBOARD_VIEW,

    PERMISSIONS.INCIDENTS_VIEW,

    PERMISSIONS.REPORTS_VIEW,
    PERMISSIONS.AUDIT_LOGS_VIEW,
  ]),
});

export function normalizeRoleName(roleName) {
  if (!roleName || typeof roleName !== "string") {
    return "";
  }

  const normalized = roleName.trim();

  if (
    normalized.toLowerCase() === "viewer / auditor" ||
    normalized.toLowerCase() === "viewer/auditor"
  ) {
    return ROLES.VIEWER_AUDITOR;
  }

  return normalized;
}

export function getPermissionsForRole(roleName) {
  const normalizedRole = normalizeRoleName(roleName);

  return ROLE_PERMISSIONS[normalizedRole] || [];
}

export function hasPermission(roleName, permission) {
  return getPermissionsForRole(roleName).includes(permission);
}

export function hasAnyRole(roleName, allowedRoles = []) {
  const normalizedRole = normalizeRoleName(roleName);

  return allowedRoles.some(
    (role) => normalizeRoleName(role) === normalizedRole
  );
}

export function requirePermission(user, permission) {
  if (!user || !hasPermission(user.role_name, permission)) {
    throw forbidden("You do not have permission to perform this action.");
  }

  return true;
}

export function requireRoles(user, allowedRoles = []) {
  if (!user || !hasAnyRole(user.role_name, allowedRoles)) {
    throw forbidden("You are not authorized to access this resource.");
  }

  return true;
}
