
"use client";

import { useEffect, useState } from "react";

export default function EquipmentForm({
  equipment,
  terminals,
  statuses,
  roleName,
  canCreate,
  canUpdate,
  onClose,
  onSaved,
}) {
  const isEditing = Boolean(equipment);

  const [form, setForm] = useState({
    equipment_name: "",
    equipment_code: "",
    terminal_id: "",
    equipment_type: "",
    status: "Operational",
    last_maintenance: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const isMaintenanceTeam = roleName === "Maintenance Team";

  useEffect(() => {
    if (equipment) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setForm({
        equipment_name: equipment.equipment_name || "",
        equipment_code: equipment.equipment_code || "",
        terminal_id: equipment.terminal_id?.toString() || "",
        equipment_type: equipment.equipment_type || "",
        status: equipment.status || "Operational",
        last_maintenance: equipment.last_maintenance
          ? new Date(equipment.last_maintenance)
              .toISOString()
              .slice(0, 16)
          : "",
      });
    }
  }, [equipment]);

  function handleChange(e) {
    setForm((previous) => ({
      ...previous,
      [e.target.name]: e.target.value,
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (isMaintenanceTeam && !isEditing) {
      setError("Maintenance Team cannot add new equipment.");
      return;
    }

    if (
      !isMaintenanceTeam &&
      (
        !form.equipment_name.trim() ||
        !form.equipment_code.trim() ||
        !form.terminal_id ||
        !form.equipment_type.trim()
      )
    ) {
      setError("Please fill in all required fields.");
      return;
    }

    setLoading(true);

    try {
      let payload;

      if (isMaintenanceTeam) {
        // Send ONLY the fields Maintenance Team is allowed to update.
        payload = {
          status: form.status,
          last_maintenance: form.last_maintenance
            ? new Date(form.last_maintenance).toISOString()
            : null,
        };
      } else {
        payload = {
          equipment_name: form.equipment_name.trim(),
          equipment_code: form.equipment_code.trim(),
          terminal_id: Number(form.terminal_id),
          equipment_type: form.equipment_type.trim(),
          status: form.status,
          last_maintenance: form.last_maintenance
            ? new Date(form.last_maintenance).toISOString()
            : null,
        };
      }

      const response = await fetch(
        isEditing
          ? `/api/equipment/${equipment.id}`
          : "/api/equipment",
        {
          method: isEditing ? "PATCH" : "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const result = await response.json();

      if (!response.ok || result.success === false) {
        throw new Error(
          result.message || result.error || "Unable to save equipment."
        );
      }

      onSaved();
      onClose();
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  if ((!isEditing && !canCreate) || (isEditing && !canUpdate)) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-white/10 bg-[#111421] p-6 shadow-2xl">

        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-white">
              {isEditing ? "Edit Equipment" : "Add Equipment"}
            </h2>
            <p className="mt-1 text-sm text-gray-400">
              {isMaintenanceTeam
                ? "Update equipment maintenance information."
                : "Enter equipment information below."}
            </p>
          </div>

          <button
            onClick={onClose}
            className="text-2xl text-gray-400 hover:text-white"
            type="button"
          >
            ×
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
            {error}
          </div>
        )}

        {isMaintenanceTeam && (
          <div className="mb-4 rounded-lg border border-[#8B7CFF]/30 bg-[#8B7CFF]/10 p-3 text-sm text-[#C4BCFF]">
            You can update only equipment status and last maintenance date.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">

          {!isMaintenanceTeam && (
            <>
              <div>
                <label className="mb-2 block text-sm text-gray-300">
                  Equipment Name *
                </label>
                <input
                  name="equipment_name"
                  value={form.equipment_name}
                  onChange={handleChange}
                  required
                  maxLength={100}
                  placeholder="e.g. Conveyor Belt"
                  className="w-full rounded-lg border border-white/10 bg-[#090B14] p-3 text-white outline-none focus:border-[#8B7CFF]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-gray-300">
                  Equipment Code *
                </label>
                <input
                  name="equipment_code"
                  value={form.equipment_code}
                  onChange={handleChange}
                  required
                  maxLength={30}
                  placeholder="e.g. EQ-001"
                  className="w-full rounded-lg border border-white/10 bg-[#090B14] p-3 text-white outline-none focus:border-[#8B7CFF]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-gray-300">
                  Equipment Type *
                </label>
                <input
                  name="equipment_type"
                  value={form.equipment_type}
                  onChange={handleChange}
                  required
                  maxLength={50}
                  placeholder="e.g. Baggage Handling"
                  className="w-full rounded-lg border border-white/10 bg-[#090B14] p-3 text-white outline-none focus:border-[#8B7CFF]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-gray-300">
                  Terminal *
                </label>
                <select
                  name="terminal_id"
                  value={form.terminal_id}
                  onChange={handleChange}
                  required
                  className="w-full rounded-lg border border-white/10 bg-[#090B14] p-3 text-white outline-none focus:border-[#8B7CFF]"
                >
                  <option value="">Select Terminal</option>
                  {terminals.map((terminal) => (
                    <option key={terminal.id} value={terminal.id}>
                      {terminal.terminal_name} ({terminal.terminal_code})
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          <div>
            <label className="mb-2 block text-sm text-gray-300">
              Status
            </label>
            <select
              name="status"
              value={form.status}
              onChange={handleChange}
              className="w-full rounded-lg border border-white/10 bg-[#090B14] p-3 text-white outline-none focus:border-[#8B7CFF]"
            >
              {[...new Set(["Operational", ...statuses, form.status])].map(
                (status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                )
              )}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm text-gray-300">
              Last Maintenance
            </label>
            <input
              type="datetime-local"
              name="last_maintenance"
              value={form.last_maintenance}
              onChange={handleChange}
              className="w-full rounded-lg border border-white/10 bg-[#090B14] p-3 text-white outline-none focus:border-[#8B7CFF]"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-white/10 px-5 py-2.5 text-gray-300 hover:bg-white/5"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading || (isMaintenanceTeam && !isEditing)}
              className="rounded-lg bg-[#8B7CFF] px-5 py-2.5 font-medium text-white hover:bg-[#7665f5] disabled:opacity-50"
            >
              {loading
                ? "Saving..."
                : isEditing
                  ? "Save Changes"
                  : "Add Equipment"}
            </button>
          </div>

        </form>
      </div>
    </div>
  );
}
