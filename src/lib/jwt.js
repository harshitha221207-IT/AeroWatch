import jwt from "jsonwebtoken";

export const AUTH_COOKIE_NAME = "aerowatch_token";
export const TOKEN_MAX_AGE_SECONDS = 60 * 60 * 24;

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET environment variable is not configured");
  }
  return secret;
}

export function createToken(user) {
  return jwt.sign(
    {
      id: user.id,
      role_id: user.role_id,
      role_name: user.role_name,
    },
    getJwtSecret(),
    { expiresIn: "1d" }
  );
}

/**
 * Verify a JWT string and return its decoded payload, or null if invalid/expired.
 */
export function verifyToken(token) {
  if (!token || typeof token !== "string") {
    return null;
  }
  try {
    return jwt.verify(token, getJwtSecret());
  } catch {
    return null;
  }
}
