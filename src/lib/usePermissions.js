"use client";

import { useCallback, useEffect, useState } from "react";

export default function usePermissions() {
  const [permissions, setPermissions] = useState([]);
  const [roleName, setRoleName] = useState("");
  const [userId, setUserId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadPermissions = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/auth/me", {
        credentials: "include",
        cache: "no-store",
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message ||
            (response.status === 401
              ? "Your session has expired. Please sign in again."
              : response.status === 403
                ? "Your role does not have permission to access this resource."
                : "Unable to verify your permissions.")
        );
      }

      setPermissions(result.permissions ?? []);
      setRoleName(result.user?.role_name ?? "");
      setUserId(result.user?.id ?? null);
    } catch (err) {
      setPermissions([]);
      setRoleName("");
      setUserId(null);
      setError(err.message || "Unable to verify your permissions.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadPermissions();
  }, [loadPermissions]);

  return {
    permissions,
    roleName,
    userId,
    loading,
    error,
    reload: loadPermissions,
  };
}
