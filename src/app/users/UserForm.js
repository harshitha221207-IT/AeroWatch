
"use client";

import { useState } from "react";

export default function UserForm({
  user,
  roles,
  currentUserId,
  onClose,
  onSuccess,
}) {
  const isEditing = Boolean(user);
  const isCurrentUser = isEditing && user.id === currentUserId;

  const [form, setForm] = useState({
    full_name: user?.full_name || "",
    email: user?.email || "",
    password: "",
    role_id: String(user?.role_id || ""),
    is_active: user ? Boolean(user.is_active) : true,
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function handleChange(e) {
    const { name, value, type, checked } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();

    try {
      setLoading(true);
      setError("");

      const payload = isEditing
        ? {
            full_name: form.full_name.trim(),
            email: form.email.trim(),
            role_id: Number(form.role_id),
            is_active: form.is_active,
          }
        : {
            full_name: form.full_name.trim(),
            email: form.email.trim(),
            password: form.password,
            role_id: Number(form.role_id),
            is_active: form.is_active,
          };

      if (isEditing && form.password) {
        payload.password = form.password;
      }

      const response = await fetch(
        isEditing ? `/api/users/${user.id}` : "/api/users",
        {
          method: isEditing ? "PATCH" : "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to save user");
      }

      onSuccess(
        isEditing
          ? "User updated successfully."
          : "User created successfully."
      );
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-white/10 bg-[#090B14] px-4 py-3 text-sm text-white outline-none focus:border-[#8B7CFF]";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4">
      <div className="my-auto w-full max-w-xl rounded-2xl border border-white/10 bg-[#111421] p-6 shadow-2xl">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold">
              {isEditing ? "Edit User" : "Add New User"}
            </h2>
            <p className="mt-1 text-sm text-gray-400">
              {isEditing
                ? `Update account details for ${user.full_name}.`
                : "Create an airport staff account."}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-2 text-gray-400 hover:bg-white/5 hover:text-white"
          >
            ✕
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-2 block text-sm text-gray-300">
              Full Name *
            </label>
            <input
              name="full_name"
              value={form.full_name}
              onChange={handleChange}
              required
              minLength={2}
              maxLength={100}
              className={inputClass}
              placeholder="Enter full name"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-gray-300">
              Email Address *
            </label>
            <input
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              required
              className={inputClass}
              placeholder="Enter email address"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-gray-300">
              {isEditing
                ? "New Password (leave blank to keep current)"
                : "Password *"}
            </label>
            <input
              type="password"
              name="password"
              value={form.password}
              onChange={handleChange}
              required={!isEditing}
              minLength={8}
              className={inputClass}
              placeholder="Enter password"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-gray-300">
              Assign Role *
            </label>
            <select
              name="role_id"
              value={form.role_id}
              onChange={handleChange}
              required
              disabled={isCurrentUser}
              className={inputClass}
            >
              <option value="">Select a role</option>
              {roles.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.name}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#090B14] p-4 text-sm text-gray-300">
            <input
              type="checkbox"
              name="is_active"
              checked={form.is_active}
              onChange={handleChange}
              disabled={isCurrentUser}
              className="h-4 w-4 accent-[#8B7CFF]"
            />
            Account is active
          </label>

          <div className="flex flex-col-reverse justify-end gap-3 border-t border-white/10 pt-5 sm:flex-row">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/10 px-5 py-3 text-sm text-gray-300 hover:bg-white/5"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-[#8B7CFF] px-5 py-3 text-sm font-semibold text-white hover:bg-[#7665ED] disabled:opacity-50"
            >
              {loading
                ? "Saving..."
                : isEditing
                  ? "Save Changes"
                  : "Create User"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
