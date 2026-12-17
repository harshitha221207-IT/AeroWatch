/**
 * Domain constants aligned with PostgreSQL CHECK constraints for AeroWatch.
 */

export const GATE_STATUSES = Object.freeze(["Available", "Occupied", "Maintenance"]);

export const FLIGHT_TYPES = Object.freeze(["Arrival", "Departure"]);

export const FLIGHT_STATUSES = Object.freeze([
  "Scheduled",
  "Boarding",
  "Delayed",
  "Departed",
  "Arrived",
  "Cancelled"
]);

export const GATE_ASSIGNMENT_STATUSES = Object.freeze([
  "Active",
  "Released",
  "Changed",
]);

export const EQUIPMENT_STATUSES = Object.freeze([
  "Operational",
  "Under Maintenance",
  "Faulty",
  "Inactive",
]);

export const INCIDENT_SEVERITIES = Object.freeze([
  "Low",
  "Medium",
  "High",
  "Critical",
]);

export const INCIDENT_STATUSES = Object.freeze([
  "Open",
  "Assigned",
  "In Progress",
  "Resolved",
  "Closed",
]);
