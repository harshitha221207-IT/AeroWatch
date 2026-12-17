/**
 * Input validation helpers for AeroWatch API routes.
 */

import { badRequest } from "@/lib/errors";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validate required non-empty fields on a payload object.
 */
export function requireFields(payload, fieldNames) {
  const missing = [];
  for (const field of fieldNames) {
    const value = payload[field];
    if (value === undefined || value === null || (typeof value === "string" && value.trim() === "")) {
      missing.push(field);
    }
  }
  if (missing.length > 0) {
    throw badRequest(`Missing required field(s): ${missing.join(", ")}`, { missing }, "VALIDATION_ERROR");
  }
}

/**
 * Normalize and validate an email address.
 */
export function validateEmail(email) {
  if (typeof email !== "string") {
    throw badRequest("Email must be a valid string", null, "INVALID_EMAIL");
  }
  const normalized = email.toLowerCase().trim();
  if (!EMAIL_REGEX.test(normalized) || normalized.length > 150) {
    throw badRequest("Please provide a valid email address", null, "INVALID_EMAIL");
  }
  return normalized;
}

/**
 * Enforce strong password policy for new accounts and password updates.
 * Rules: at least 8 characters, uppercase, lowercase, digit, and special character.
 */
export function validatePasswordStrength(password) {
  if (typeof password !== "string") {
    throw badRequest("Password must be a string", null, "WEAK_PASSWORD");
  }
  const issues = [];
  if (password.length < 8) issues.push("at least 8 characters");
  if (!/[A-Z]/.test(password)) issues.push("one uppercase letter");
  if (!/[a-z]/.test(password)) issues.push("one lowercase letter");
  if (!/[0-9]/.test(password)) issues.push("one number");
  if (!/[^A-Za-z0-9]/.test(password)) issues.push("one special character");

  if (issues.length > 0) {
    throw badRequest(
      `Password must contain ${issues.join(", ")}`,
      { requirements: issues },
      "WEAK_PASSWORD"
    );
  }
}

/**
 * Parse and validate a positive integer ID.
 */
export function parsePositiveInt(value, fieldName = "id") {
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value) || value <= 0) {
      throw badRequest(`${fieldName} must be a positive integer`, null, "INVALID_ID");
    }
    return value;
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (/^\d+$/.test(trimmed)) {
      const parsed = Number(trimmed);
      if (Number.isSafeInteger(parsed) && parsed > 0) {
        return parsed;
      }
    }
  }

  throw badRequest(`${fieldName} must be a positive integer`, null, "INVALID_ID");
}

/**
 * Validate a strict boolean value.
 */
export function validateBoolean(value, fieldName = "value") {
  if (typeof value !== "boolean") {
    throw badRequest(`${fieldName} must be a boolean`, null, "VALIDATION_ERROR");
  }
  return value;
}

/**
 * Validate a short uppercase identifier/code (e.g., terminal_code, airline_code, gate_number).
 */
export function validateCode(value, fieldName, { minLength = 1, maxLength = 20 } = {}) {
  const trimmed = validateString(value, fieldName, { minLength, maxLength }).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9_-]*$/.test(trimmed)) {
    throw badRequest(
      `${fieldName} must contain only letters, numbers, hyphens, or underscores`,
      null,
      "VALIDATION_ERROR"
    );
  }
  return trimmed;
}

/**
 * Validate a string against an allowed list of enum values.
 */
export function validateEnum(value, allowedValues, fieldName = "value") {
  if (typeof value !== "string" || !allowedValues.includes(value)) {
    throw badRequest(
      `Invalid ${fieldName}. Allowed values: ${allowedValues.join(", ")}`,
      { allowed: allowedValues },
      "INVALID_ENUM"
    );
  }
  return value;
}

/**
 * Trim and validate a non-empty string with an optional max length.
 */
export function validateString(value, fieldName, { minLength = 1, maxLength = 255 } = {}) {
  if (typeof value !== "string") {
    throw badRequest(`${fieldName} must be a string`, null, "VALIDATION_ERROR");
  }
  const trimmed = value.trim();
  if (trimmed.length < minLength) {
    throw badRequest(`${fieldName} must be at least ${minLength} character(s)`, null, "VALIDATION_ERROR");
  }
  if (trimmed.length > maxLength) {
    throw badRequest(`${fieldName} must not exceed ${maxLength} characters`, null, "VALIDATION_ERROR");
  }
  return trimmed;
}

/**
 * Validate an ISO/datetime timestamp string and return a Date instance.
 */
export function validateTimestamp(value, fieldName = "timestamp") {
  if (typeof value !== "string" || value.trim() === "") {
    throw badRequest(`${fieldName} must be a valid date-time string`, null, "INVALID_TIMESTAMP");
  }
  const parsed = new Date(value.trim());
  if (Number.isNaN(parsed.getTime())) {
    throw badRequest(`${fieldName} is not a valid date-time`, null, "INVALID_TIMESTAMP");
  }
  return parsed;
}
