
"use client";

import { useEffect, useState } from "react";

export default function EditFlightForm({ flight, roleName, onUpdated }) {
  const [open, setOpen] = useState(false);
  const [airlines, setAirlines] = useState([]);
  const [gates, setGates] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [form, setForm] = useState({});
  const isGateCoordinator = roleName === "Gate Coordinator";

  function formatDateTime(value) {
    if (!value) return "";
    const date = new Date(value);
    const offset = date.getTimezoneOffset();
    return new Date(date.getTime() - offset * 60000)
      .toISOString()
      .slice(0, 16);
  }

  useEffect(() => {
    if (!open) return;

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm({
      airline_id: String(flight.airline_id ?? ""),
      flight_number: flight.flight_number ?? "",
      flight_type: flight.flight_type ?? "Departure",
      origin: flight.origin ?? "",
      destination: flight.destination ?? "",
      scheduled_time: formatDateTime(flight.scheduled_time),
      actual_time: formatDateTime(flight.actual_time),
      gate_id: flight.gate_id ? String(flight.gate_id) : "",
      status: isGateCoordinator ? "Boarding" : flight.status ?? "Scheduled",
    });

    async function loadOptions() {
      if (isGateCoordinator) {
        setLoadingOptions(false);
        return;
      }

      setLoadingOptions(true);
      setError("");

      try {
        const [airlineResponse, gateResponse] = await Promise.all([
          fetch("/api/airlines", {
            credentials: "include",
            cache: "no-store",
          }),
          fetch("/api/gates", {
            credentials: "include",
            cache: "no-store",
          }),
        ]);

        const airlineResult = await airlineResponse.json();
        const gateResult = await gateResponse.json();

        if (!airlineResponse.ok || !airlineResult.success) {
          throw new Error(airlineResult.message || "Unable to load airlines.");
        }

        if (!gateResponse.ok || !gateResult.success) {
          throw new Error(gateResult.message || "Unable to load gates.");
        }

        const airlineData = airlineResult.data ?? airlineResult;
        const gateData = gateResult.data ?? gateResult;

        setAirlines(airlineData.airlines ?? []);
        setGates(gateData.gates ?? []);
      } catch (err) {
        setError(err.message || "Unable to load form options.");
      } finally {
        setLoadingOptions(false);
      }
    }

    loadOptions();
  }, [open, flight, isGateCoordinator]);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const payload = isGateCoordinator
        ? { status: "Boarding" }
        : {
            ...form,
            airline_id: Number(form.airline_id),
            gate_id: form.gate_id ? Number(form.gate_id) : null,
            scheduled_time: new Date(form.scheduled_time).toISOString(),
            actual_time: form.actual_time
              ? new Date(form.actual_time).toISOString()
              : null,
          };

      const response = await fetch(`/api/flights/${flight.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to update flight.");
      }

      setMessage("Flight updated successfully.");

      if (onUpdated) await onUpdated();

      setTimeout(() => {
        setOpen(false);
        setMessage("");
      }, 900);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-white/10 bg-[#0B0E18] px-4 py-3 text-sm text-white outline-none focus:border-[#8B7CFF]/60";

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="rounded-lg border border-[#8B7CFF]/30 px-3 py-2 text-xs font-semibold text-[#A99EFF] transition hover:bg-[#8B7CFF]/10"
      >
        Edit
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm">
      <div className="my-auto w-full max-w-2xl rounded-2xl border border-white/10 bg-[#111421] p-6 shadow-2xl">
        <div className="mb-6 flex items-start justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#A99EFF]">
              Flight Operations
            </p>
            <h2 className="mt-2 text-xl font-bold text-white">
              Edit Flight — {flight.flight_number}
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Update the flight information below.
            </p>
          </div>

          <button
            onClick={() => {
              setOpen(false);
              setError("");
              setMessage("");
            }}
            className="rounded-lg px-3 py-2 text-gray-400 hover:bg-white/10 hover:text-white"
            aria-label="Close form"
          >
            ✕
          </button>
        </div>

        {loadingOptions ? (
          <p className="py-10 text-center text-sm text-gray-400">
            Loading flight options...
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              {isGateCoordinator ? (
                <label className="space-y-2 text-xs text-gray-400 sm:col-span-2">
                  Boarding Status *
                  <select
                    name="status"
                    value="Boarding"
                    onChange={updateField}
                    className={inputClass}
                  >
                    <option value="Boarding">Boarding</option>
                  </select>
                </label>
              ) : (
                <>
              <label className="space-y-2 text-xs text-gray-400">
                Airline *
                <select
                  name="airline_id"
                  value={form.airline_id ?? ""}
                  onChange={updateField}
                  required
                  className={inputClass}
                >
                  <option value="">Select airline</option>
                  {airlines.map((airline) => (
                    <option key={airline.id} value={airline.id}>
                      {airline.airline_name} ({airline.airline_code})
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-2 text-xs text-gray-400">
                Flight Number *
                <input
                  name="flight_number"
                  value={form.flight_number ?? ""}
                  onChange={updateField}
                  required
                  minLength={2}
                  maxLength={20}
                  className={inputClass}
                />
              </label>

              <label className="space-y-2 text-xs text-gray-400">
                Flight Type *
                <select
                  name="flight_type"
                  value={form.flight_type ?? "Departure"}
                  onChange={updateField}
                  className={inputClass}
                >
                  <option value="Arrival">Arrival</option>
                  <option value="Departure">Departure</option>
                </select>
              </label>

              <label className="space-y-2 text-xs text-gray-400">
                Status
                <select
                  name="status"
                  value={form.status ?? "Scheduled"}
                  onChange={updateField}
                  className={inputClass}
                >
                  {["Scheduled", "Boarding", "Delayed", "Departed", "Arrived", "Cancelled"].map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
              </label>

              <label className="space-y-2 text-xs text-gray-400">
                Origin *
                <input
                  name="origin"
                  value={form.origin ?? ""}
                  onChange={updateField}
                  required
                  className={inputClass}
                />
              </label>

              <label className="space-y-2 text-xs text-gray-400">
                Destination *
                <input
                  name="destination"
                  value={form.destination ?? ""}
                  onChange={updateField}
                  required
                  className={inputClass}
                />
              </label>

              <label className="space-y-2 text-xs text-gray-400">
                Scheduled Time *
                <input
                  type="datetime-local"
                  name="scheduled_time"
                  value={form.scheduled_time ?? ""}
                  onChange={updateField}
                  required
                  className={inputClass}
                />
              </label>

              <label className="space-y-2 text-xs text-gray-400">
                Actual Time (Optional)
                <input
                  type="datetime-local"
                  name="actual_time"
                  value={form.actual_time ?? ""}
                  onChange={updateField}
                  className={inputClass}
                />
              </label>

              <label className="space-y-2 text-xs text-gray-400 sm:col-span-2">
                Assign Gate
                <select
                  name="gate_id"
                  value={form.gate_id ?? ""}
                  onChange={updateField}
                  className={inputClass}
                >
                  <option value="">No gate assigned</option>
                  {gates.map((gate) => (
                    <option key={gate.id} value={gate.id}>
                      {gate.gate_number} – {gate.terminal_code || gate.terminal_name}
                    </option>
                  ))}
                </select>
              </label>
                </>
              )}
            </div>

            {error && (
              <p className="rounded-xl border border-red-400/20 bg-red-400/5 p-3 text-sm text-red-300">
                {error}
              </p>
            )}

            {message && (
              <p className="rounded-xl border border-[#C7F36B]/20 bg-[#C7F36B]/5 p-3 text-sm text-[#C7F36B]">
                {message}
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
                  (!isGateCoordinator &&
                    (loadingOptions || airlines.length === 0))
                }
                className="rounded-xl bg-[#8B7CFF] px-5 py-3 text-sm font-semibold text-[#090B14] hover:bg-[#A99EFF] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
