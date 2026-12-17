/**
 * Standardized API error class and response helpers for AeroWatch.
 */

export class ApiError extends Error {
  constructor(statusCode, message, code = "API_ERROR", details = null) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function badRequest(message, details = null, code = "BAD_REQUEST") {
  return new ApiError(400, message, code, details);
}

export function unauthorized(message = "Authentication required", code = "UNAUTHORIZED") {
  return new ApiError(401, message, code);
}

export function forbidden(message = "Insufficient permissions", code = "FORBIDDEN") {
  return new ApiError(403, message, code);
}

export function notFound(message = "Resource not found", code = "NOT_FOUND") {
  return new ApiError(404, message, code);
}

export function conflict(message = "Resource conflict", details = null, code = "CONFLICT") {
  return new ApiError(409, message, code, details);
}

/**
 * Safely parse a JSON request body, throwing a 400 ApiError on malformed JSON.
 */
export async function parseJsonBody(request) {
  try {
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw badRequest("Request body must be a JSON object");
    }
    return body;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw badRequest("Invalid JSON request body", null, "INVALID_JSON");
  }
}

/**
 * Build a consistent JSON success response.
 */
export function apiSuccess(payload = {}, status = 200) {
  return Response.json({ success: true, ...payload }, { status });
}

/**
 * Map known application and PostgreSQL errors into structured JSON responses.
 */
export function handleApiError(error, context = "API Error") {
  if (error instanceof ApiError) {
    const body = {
      success: false,
      message: error.message,
      code: error.code,
    };
    if (error.details) {
      body.details = error.details;
    }
    return Response.json(body, { status: error.statusCode });
  }

  // Handle PostgreSQL constraint & syntax error codes cleanly
  if (error && typeof error === "object" && error.code) {
    switch (error.code) {
      case "23505":
        return Response.json(
          {
            success: false,
            message: "A record with this unique value already exists",
            code: "DUPLICATE_ENTRY",
          },
          { status: 409 }
        );
      case "23503":
        return Response.json(
          {
            success: false,
            message: "Referenced record does not exist",
            code: "INVALID_REFERENCE",
          },
          { status: 400 }
        );
      case "23514":
        return Response.json(
          {
            success: false,
            message: "Value violates allowed status or field constraints",
            code: "CONSTRAINT_VIOLATION",
          },
          { status: 400 }
        );
      case "22P02":
        return Response.json(
          {
            success: false,
            message: "Invalid identifier or data format",
            code: "INVALID_FORMAT",
          },
          { status: 400 }
        );
      default:
        break;
    }
  }

  console.error(`${context}:`, error);

  return Response.json(
    {
      success: false,
      message: "Internal server error",
      code: "INTERNAL_ERROR",
    },
    { status: 500 }
  );
}
