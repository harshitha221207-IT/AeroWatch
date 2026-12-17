"use client";

import { useState } from "react";

const inputClass =
  "w-full rounded-xl border border-white/10 bg-[#0B0E18] px-4 py-3 text-sm text-white outline-none focus:border-[#8B7CFF]/60";

const NON_ASSIGNABLE_STATUSES = new Set([
  "Departed",
  "Arrived",
  "Cancelled",
]);

export default function GateAssignmentForm({
  mode,
  gate,
  assignment,
  flights,
  gates,
  onSaved,
}) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [flightId, setFlightId] = useState("");
  const [targetGateId, setTargetGateId] = useState("");

  const eligibleFlights = flights.filter(
    (flight) =>
      !NON_ASSIGNABLE_STATUSES.has(flight.status) && !flight.gate_id
  );

  const availableTargetGates = gates.filter(
    (item) => item.id !== gate.id && item.status === "Available"
  );

  function openForm() {
    setFlightId("");
    setTargetGateId("");
    setError("");
    setOpen(true);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      let url = "/api/gate-assignments";
      let method = "POST";
      let payload;

      if (mode === "assign") {
        payload = {
          flight_id: Number(flightId),
          gate_id: gate.id,
        };
      } else {
        url = `/api/gate-assignments/${assignment.id}`;
        method = "PATCH";
        payload =
          mode === "release"
            ? { status: "Released" }
            : { gate_id: Number(targetGateId) };
      }

      const response = await fetch(url, {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to update gate assignment.");
      }

      const message =
        mode === "assign"
          ? "Gate assigned successfully."
          : mode === "reassign"
            ? "Gate reassigned successfully."
            : "Gate assignment released successfully.";

      await onSaved(message);
      setOpen(false);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  const triggerLabel =
    mode === "assign"
      ? "Assign Flight"
      : mode === "reassign"
        ? "Reassign"
        : "Release";

  if (!open) {
    return (
      <button
        type="button"
        onClick={openForm}
        className={
          mode === "release"
            ? "rounded-lg border border-red-400/20 px-3 py-2 text-xs font-semibold text-red-300 transition hover:bg-red-400/10"
            : "rounded-lg border border-[#8B7CFF]/30 px-3 py-2 text-xs font-semibold text-[#A99EFF] transition hover:bg-[#8B7CFF]/10"
        }
      >
        {triggerLabel}
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm">
      <div className="my-auto w-full max-w-lg rounded-2xl border border-white/10 bg-[#111421] p-6 shadow-2xl">
        <div className="mb-6 flex items-start justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#A99EFF]">
              Gate Assignment
            </p>
            <h2 className="mt-2 text-xl font-bold text-white">
              {mode === "assign"
                ? `Assign Flight to ${gate.gate_number}`
                : mode === "reassign"
                  ? `Reassign ${assignment.flight_number}`
                  : `Release ${assignment.flight_number}`}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg px-3 py-2 text-gray-400 hover:bg-white/10 hover:text-white"
            aria-label="Close assignment form"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {mode === "assign" && (
            <label className="block space-y-2 text-xs text-gray-400">
              Flight *
              <select
                value={flightId}
                onChange={(event) => setFlightId(event.target.value)}
                required
                className={inputClass}
              >
                <option value="">Select an unassigned flight</option>
                {eligibleFlights.map((flight) => (
                  <option key={flight.id} value={flight.id}>
                    {flight.flight_number} - {flight.origin} →{" "}
                    {flight.destination} ({flight.status})
                  </option>
                ))}
              </select>
            </label>
          )}

          {mode === "reassign" && (
            <label className="block space-y-2 text-xs text-gray-400">
              Target Gate *
              <select
                value={targetGateId}
                onChange={(event) => setTargetGateId(event.target.value)}
                required
                className={inputClass}
              >
                <option value="">Select available gate</option>
                {availableTargetGates.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.gate_number} -{" "}
                    {item.terminal_code || item.terminal_name}
                  </option>
                ))}
              </select>
            </label>
          )}

          {mode === "release" && (
            <p className="rounded-xl border border-red-400/20 bg-red-400/5 p-4 text-sm text-red-200">
              This will release the active assignment and mark the gate
              available.
            </p>
          )}

          {mode === "assign" && eligibleFlights.length === 0 && (
            <p className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-gray-400">
              No eligible unassigned flights are currently available.
            </p>
          )}

          {mode === "reassign" && availableTargetGates.length === 0 && (
            <p className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-gray-400">
              No other available gates are currently available.
            </p>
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
                (mode === "assign" && eligibleFlights.length === 0) ||
                (mode === "reassign" &&
                  availableTargetGates.length === 0)
              }
              className={
                mode === "release"
                  ? "rounded-xl bg-red-400 px-5 py-3 text-sm font-semibold text-[#090B14] hover:bg-red-300 disabled:cursor-not-allowed disabled:opacity-50"
                  : "rounded-xl bg-[#8B7CFF] px-5 py-3 text-sm font-semibold text-[#090B14] hover:bg-[#A99EFF] disabled:cursor-not-allowed disabled:opacity-50"
              }
            >
              {saving
                ? "Saving..."
                : mode === "assign"
                  ? "Assign Flight"
                  : mode === "reassign"
                    ? "Reassign Gate"
                    : "Release Assignment"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
