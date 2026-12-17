
"use client";

import { useEffect, useState } from "react";

export default function AddFlightForm({ onCreated }) {
  const [open, setOpen] = useState(false);
  const [airlines, setAirlines] = useState([]);
  const [gates, setGates] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [form, setForm] = useState({
    airline_id: "",
    flight_number: "",
    flight_type: "Departure",
    origin: "",
    destination: "",
    scheduled_time: "",
    gate_id: "",
    status: "Scheduled",
  });

  useEffect(() => {
    if (!open) return;

    async function loadOptions() {
      setLoadingOptions(true);
      setError("");

      try {
        const [airlineResponse, gateResponse] = await Promise.all([
          fetch("/api/airlines", {
            credentials: "include",
            cache: "no-store",
          }),
          fetch("/api/gates?status=Available", {
            credentials: "include",
            cache: "no-store",
          }),
        ]);

        const airlineResult = await airlineResponse.json();
        const gateResult = await gateResponse.json();

        if (!airlineResponse.ok || !airlineResult.success) {
          throw new Error(
            airlineResult.message || "Unable to load airlines."
          );
        }

        if (!gateResponse.ok || !gateResult.success) {
          throw new Error(
            gateResult.message || "Unable to load available gates."
          );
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
  }, [open]);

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
      const payload = {
        ...form,
        airline_id: Number(form.airline_id),
        gate_id: form.gate_id ? Number(form.gate_id) : null,
        scheduled_time: new Date(form.scheduled_time).toISOString(),
      };

      const response = await fetch("/api/flights", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to create flight.");
      }

      setMessage("Flight created successfully.");

      setForm({
        airline_id: "",
        flight_number: "",
        flight_type: "Departure",
        origin: "",
        destination: "",
        scheduled_time: "",
        gate_id: "",
        status: "Scheduled",
      });

      if (onCreated) await onCreated();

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
        className="rounded-xl bg-[#8B7CFF] px-5 py-3 text-sm font-semibold text-[#090B14] transition hover:bg-[#A99EFF]"
      >
        + Add New Flight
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
              Create New Flight
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Enter the flight information below.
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
            Loading airlines and gates...
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-2 text-xs text-gray-400">
                Airline *
                <select
                  name="airline_id"
                  value={form.airline_id}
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
                  value={form.flight_number}
                  onChange={updateField}
                  required
                  minLength={2}
                  maxLength={20}
                  placeholder="e.g. AI202"
                  className={inputClass}
                />
              </label>

              <label className="space-y-2 text-xs text-gray-400">
                Flight Type *
                <select
                  name="flight_type"
                  value={form.flight_type}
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
                  value={form.status}
                  onChange={updateField}
                  className={inputClass}
                >
                  <option value="Scheduled">Scheduled</option>
                  <option value="Boarding">Boarding</option>
                  <option value="Delayed">Delayed</option>
                  <option value="Departed">Departed</option>
                  <option value="Arrived">Arrived</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </label>

              <label className="space-y-2 text-xs text-gray-400">
                Origin *
                <input
                  name="origin"
                  value={form.origin}
                  onChange={updateField}
                  required
                  minLength={2}
                  maxLength={100}
                  placeholder="e.g. Chennai"
                  className={inputClass}
                />
              </label>

              <label className="space-y-2 text-xs text-gray-400">
                Destination *
                <input
                  name="destination"
                  value={form.destination}
                  onChange={updateField}
                  required
                  minLength={2}
                  maxLength={100}
                  placeholder="e.g. Mumbai"
                  className={inputClass}
                />
              </label>

              <label className="space-y-2 text-xs text-gray-400">
                Scheduled Time *
                <input
                  type="datetime-local"
                  name="scheduled_time"
                  value={form.scheduled_time}
                  onChange={updateField}
                  required
                  className={inputClass}
                />
              </label>

              <label className="space-y-2 text-xs text-gray-400">
                Assign Gate (Optional)
                <select
                  name="gate_id"
                  value={form.gate_id}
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
                disabled={saving || loadingOptions || airlines.length === 0}
                className="rounded-xl bg-[#8B7CFF] px-5 py-3 text-sm font-semibold text-[#090B14] hover:bg-[#A99EFF] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Creating..." : "Create Flight"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
