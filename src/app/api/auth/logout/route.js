import { cookies } from "next/headers";
import {
  AUTH_COOKIE_NAME,
  extractToken,
  getCookieOptions,
  verifyToken,
} from "@/lib/auth";
import { getClientIp, logAudit } from "@/lib/audit";
import { apiSuccess, handleApiError } from "@/lib/errors";

export async function POST(request) {
  try {
    const token = await extractToken(request);
    const decoded = verifyToken(token);

    if (decoded?.id) {
      await logAudit({
        userId: decoded.id,
        action: "USER_LOGOUT",
        entityType: "user",
        entityId: decoded.id,
        details: { role: decoded.role_name },
        ipAddress: getClientIp(request),
      });
    }

    const cookieStore = await cookies();
    cookieStore.set(AUTH_COOKIE_NAME, "", getCookieOptions(0));

    return apiSuccess({ message: "Logged out successfully" });
  } catch (error) {
    return handleApiError(error, "Logout error");
  }
}
