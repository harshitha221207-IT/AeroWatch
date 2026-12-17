"use client";

import { useState } from "react";

const GATE_STATUSES = ["Available", "Occupied", "Maintenance"];

const inputClass =
  "w-full rounded-xl border border-white/10 bg-[#0B0E18] px-4 py-3 text-sm text-white outline-none focus:border-[#8B7CFF]/60";

export default function GateForm({
  gate,
  terminals,
  canManage,
  canUpdateStatus,
  onSaved,
}) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    terminal_id: "",
    gate_number: "",
    status: "Available",
  });

  const isCreate = !gate;
  const canEditDetails = canManage;
  const canEditStatus = canManage || canUpdateStatus;

  function openForm() {
    setForm({
      terminal_id: gate ? String(gate.terminal_id ?? "") : "",
      gate_number: gate?.gate_number ?? "",
      status: gate?.status ?? "Available",
    });
    setError("");
    setOpen(true);
  }

  function updateField(event) {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      const payload = canEditDetails
        ? {
            terminal_id: Number(form.terminal_id),
            gate_number: form.gate_number.trim().toUpperCase(),
            status: form.status,
          }
        : { status: form.status };

      const response = await fetch(
        isCreate ? "/api/gates" : `/api/gates/${gate.id}`,
        {
          method: isCreate ? "POST" : "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message ||
            (isCreate ? "Unable to create gate." : "Unable to update gate.")
        );
      }

      await onSaved(
        isCreate ? "Gate created successfully." : "Gate updated successfully."
      );
      setOpen(false);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    if (isCreate && !canManage) return null;
    if (!isCreate && !canEditDetails && !canEditStatus) return null;

    return (
      <button
        type="button"
        onClick={openForm}
        className={
          isCreate
            ? "rounded-xl bg-[#8B7CFF] px-5 py-3 text-sm font-semibold text-[#090B14] transition hover:bg-[#A99EFF]"
            : "rounded-lg border border-[#8B7CFF]/30 px-3 py-2 text-xs font-semibold text-[#A99EFF] transition hover:bg-[#8B7CFF]/10"
        }
      >
        {isCreate ? "+ Add Gate" : "Edit"}
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm">
      <div className="my-auto w-full max-w-lg rounded-2xl border border-white/10 bg-[#111421] p-6 shadow-2xl">
        <div className="mb-6 flex items-start justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#A99EFF]">
              Gate Operations
            </p>
            <h2 className="mt-2 text-xl font-bold text-white">
              {isCreate ? "Create New Gate" : "Update Gate"}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg px-3 py-2 text-gray-400 hover:bg-white/10 hover:text-white"
            aria-label="Close gate form"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {canEditDetails && (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-2 text-xs text-gray-400">
                Terminal *
                <select
                  name="terminal_id"
                  value={form.terminal_id}
                  onChange={updateField}
                  required
                  className={inputClass}
                >
                  <option value="">Select terminal</option>
                  {terminals.map((terminal) => (
                    <option key={terminal.id} value={terminal.id}>
                      {terminal.terminal_code} - {terminal.terminal_name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-2 text-xs text-gray-400">
                Gate Number *
                <input
                  name="gate_number"
                  value={form.gate_number}
                  onChange={updateField}
                  required
                  minLength={1}
                  maxLength={20}
                  placeholder="e.g. A1"
                  className={inputClass}
                />
              </label>
            </div>
          )}

          {canEditStatus && (
            <label className="block space-y-2 text-xs text-gray-400">
              Gate Status *
              <select
                name="status"
                value={form.status}
                onChange={updateField}
                className={inputClass}
              >
                {GATE_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>
          )}

          {error && (
            <p className="rounded-xl border border-red-400/20 bg-red-400/5 p-3 text-sm text-red-300">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-3 border-t border-white/10 pt-5">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-xl border border-white/10 px-5 py-3 text-sm text-gray-300 hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                saving ||
                (isCreate && terminals.length === 0) ||
                (!canEditDetails && !canEditStatus)
              }
              className="rounded-xl bg-[#8B7CFF] px-5 py-3 text-sm font-semibold text-[#090B14] hover:bg-[#A99EFF] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving
                ? "Saving..."
                : isCreate
                  ? "Create Gate"
                  : "Update Gate"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
