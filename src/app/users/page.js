
"use client";

import { useCallback, useEffect, useState } from "react";
import UserForm from "./UserForm";
import AppSidebar from "../AppSidebar";
import usePermissions from "@/lib/usePermissions";

const ROLES = [
  { id: 1, name: "Operations Admin" },
  { id: 2, name: "Duty Manager" },
  { id: 3, name: "Gate Coordinator" },
  { id: 4, name: "Maintenance Team" },
  { id: 5, name: "Viewer/Auditor" },
];

export default function UsersPage() {
  const {
    permissions,
    userId: currentUserId,
    loading: permissionLoading,
    error: permissionError,
  } = usePermissions();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [roleId, setRoleId] = useState("");
  const [activeStatus, setActiveStatus] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingUser, setEditingUser] = useState(null);

  const canViewUsers = permissions.includes("users:view");
  const canManageUsers = permissions.includes("users:manage");

  const fetchUsers = useCallback(async () => {
    if (!canViewUsers) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams();

      if (search.trim()) params.set("search", search.trim());
      if (roleId) params.set("role_id", roleId);
      if (activeStatus) params.set("is_active", activeStatus);

      const response = await fetch(`/api/users?${params.toString()}`, {
        credentials: "include",
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to load users");
      }

      setUsers(data.users || []);
    } catch (err) {
      setError(err.message || "Unable to load users");
    } finally {
      setLoading(false);
    }
  }, [search, roleId, activeStatus, canViewUsers]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchUsers();
  }, [fetchUsers]);

  function openCreateForm() {
    setEditingUser(null);
    setShowForm(true);
  }

  function openEditForm(user) {
    setEditingUser(user);
    setShowForm(true);
  }

  function handleFormSuccess(message) {
    setShowForm(false);
    setEditingUser(null);
    setSuccess(message);
    fetchUsers();
  }

  const totalUsers = users.length;
  const activeUsers = users.filter((user) => user.is_active).length;
  const inactiveUsers = users.filter((user) => !user.is_active).length;
  const adminUsers = users.filter(
    (user) => user.role_name === "Operations Admin"
  ).length;

  return (
    <main className="min-h-screen bg-[#090B14] text-[#F0EFFA]">
      <div className="flex min-h-screen">
        <AppSidebar permissions={permissions} activeHref="/users" />

        <section className="min-w-0 flex-1 p-5 sm:p-8">
          <div className="mx-auto max-w-7xl">
            <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm text-[#8B7CFF]">
                  ADMINISTRATION
                </p>
                <h2 className="mt-2 text-3xl font-bold">
                  User Management
                </h2>
                <p className="mt-2 text-sm text-gray-400">
                  Manage airport staff accounts and access roles.
                </p>
              </div>

              {canManageUsers && (
                <button
                  onClick={openCreateForm}
                  className="rounded-xl bg-[#8B7CFF] px-5 py-3 text-sm font-semibold text-white hover:bg-[#7665ED]"
                >
                  + Add User
                </button>
              )}
            </div>

            {error && (
              <div className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
                {error}
              </div>
            )}

            {permissionError && (
              <div className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
                {permissionError}
              </div>
            )}

            {!permissionLoading &&
              !canViewUsers &&
              !permissionError && (
                <div className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
                  Your role does not have permission to view user management.
                </div>
              )}

            {success && (
              <div className="mb-5 rounded-xl border border-green-500/20 bg-green-500/10 p-4 text-sm text-green-300">
                {success}
              </div>
            )}

            <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                ["Total Users", totalUsers, "text-white"],
                ["Active Users", activeUsers, "text-green-300"],
                ["Inactive Users", inactiveUsers, "text-red-300"],
                ["Operations Admins", adminUsers, "text-[#A99EFF]"],
              ].map(([label, value, color]) => (
                <div
                  key={label}
                  className="rounded-2xl border border-white/10 bg-[#111421] p-5"
                >
                  <p className="text-sm text-gray-400">{label}</p>
                  <p className={`mt-3 text-3xl font-bold ${color}`}>
                    {value}
                  </p>
                </div>
              ))}
            </div>

            <div className="mb-6 rounded-2xl border border-white/10 bg-[#111421] p-5">
              <h3 className="mb-4 font-semibold">Search and Filters</h3>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name or email..."
                  className="rounded-xl border border-white/10 bg-[#090B14] px-4 py-3 text-sm outline-none focus:border-[#8B7CFF]"
                />

                <select
                  value={roleId}
                  onChange={(e) => setRoleId(e.target.value)}
                  className="rounded-xl border border-white/10 bg-[#090B14] px-4 py-3 text-sm outline-none"
                >
                  <option value="">All Roles</option>
                  {ROLES.map((role) => (
                    <option key={role.id} value={role.id}>
                      {role.name}
                    </option>
                  ))}
                </select>

                <select
                  value={activeStatus}
                  onChange={(e) => setActiveStatus(e.target.value)}
                  className="rounded-xl border border-white/10 bg-[#090B14] px-4 py-3 text-sm outline-none"
                >
                  <option value="">All Statuses</option>
                  <option value="true">Active</option>
                  <option value="false">Inactive</option>
                </select>
              </div>

              <button
                onClick={() => {
                  setSearch("");
                  setRoleId("");
                  setActiveStatus("");
                }}
                className="mt-4 text-sm text-[#A99EFF] hover:text-white"
              >
                Clear filters
              </button>
            </div>

            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#111421]">
              <div className="flex flex-col justify-between gap-3 border-b border-white/10 p-5 sm:flex-row sm:items-center">
                <div>
                  <h3 className="font-semibold">Staff Accounts</h3>
                  <p className="mt-1 text-xs text-gray-500">
                    {users.length} user(s) found
                  </p>
                </div>

                <button
                  onClick={fetchUsers}
                  className="rounded-lg border border-white/10 px-4 py-2 text-sm text-gray-300 hover:bg-white/5"
                >
                  Refresh
                </button>
              </div>

              {loading ? (
                <div className="p-10 text-center text-gray-400">
                  Loading users...
                </div>
              ) : users.length === 0 ? (
                <div className="p-10 text-center text-gray-400">
                  No users found.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[850px] text-left text-sm">
                    <thead className="bg-white/[0.03] text-xs uppercase text-gray-500">
                      <tr>
                        <th className="px-5 py-4">User</th>
                        <th className="px-5 py-4">Role</th>
                        <th className="px-5 py-4">Account Status</th>
                        <th className="px-5 py-4">Created</th>
                        <th className="px-5 py-4">Action</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-white/5">
                      {users.map((user) => (
                        <tr key={user.id} className="hover:bg-white/[0.02]">
                          <td className="px-5 py-4">
                            <p className="font-semibold">{user.full_name}</p>
                            <p className="mt-1 text-xs text-gray-500">
                              {user.email}
                            </p>
                            <p className="mt-1 text-xs text-gray-600">
                              ID: {user.id}
                            </p>
                          </td>

                          <td className="px-5 py-4 text-gray-300">
                            {user.role_name}
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={`rounded-full px-3 py-1 text-xs ${
                                user.is_active
                                  ? "bg-green-500/10 text-green-300"
                                  : "bg-red-500/10 text-red-300"
                              }`}
                            >
                              {user.is_active ? "Active" : "Inactive"}
                            </span>
                          </td>

                          <td className="whitespace-nowrap px-5 py-4 text-gray-400">
                            {user.created_at
                              ? new Date(user.created_at).toLocaleDateString()
                              : "—"}
                          </td>

                          <td className="px-5 py-4">
                            {canManageUsers && (
                              <button
                                onClick={() => openEditForm(user)}
                                className="rounded-lg border border-[#8B7CFF]/30 px-3 py-2 text-xs text-[#A99EFF] hover:bg-[#8B7CFF]/10"
                              >
                                Edit User
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      {showForm && (
        <UserForm
          user={editingUser}
          roles={ROLES}
          currentUserId={currentUserId}
          onClose={() => {
            setShowForm(false);
            setEditingUser(null);
          }}
          onSuccess={handleFormSuccess}
        />
      )}
    </main>
  );
}
