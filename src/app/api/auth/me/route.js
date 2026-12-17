import { authenticateRequest } from "@/lib/auth";
import { apiSuccess, handleApiError } from "@/lib/errors";
import { getPermissionsForRole } from "@/lib/rbac";

export async function GET(request) {
  try {
    const user = await authenticateRequest(request);

    return apiSuccess({
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        role_id: user.role_id,
        role_name: user.role_name,
        is_active: user.is_active,
        created_at: user.created_at,
      },
      permissions: getPermissionsForRole(user.role_name),
    });
  } catch (error) {
    return handleApiError(error, "Get current user error");
  }
}
