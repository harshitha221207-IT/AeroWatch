
"use client";

import { useState } from "react";

const SEVERITIES = ["Low", "Medium", "High", "Critical"];

const inputClass =
  "w-full rounded-xl border border-white/10 bg-[#0B0E18] px-4 py-3 text-sm text-white outline-none placeholder:text-gray-600 focus:border-[#8B7CFF]/60";

export default function IncidentForm({ onCreated }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "",
    severity: "Medium",
    flight_id: "",
    equipment_id: "",
  });

  function updateField(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (
      form.flight_id.trim() &&
      (!Number.isInteger(Number(form.flight_id)) || Number(form.flight_id) <= 0)
    ) {
      setError("Flight ID must be a positive number.");
      return;
    }

    if (
      form.equipment_id.trim() &&
      (!Number.isInteger(Number(form.equipment_id)) || Number(form.equipment_id) <= 0)
    ) {
      setError("Equipment ID must be a positive number.");
      return;
    }

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category.trim(),
      severity: form.severity,
      flight_id: form.flight_id.trim() ? Number(form.flight_id) : null,
      equipment_id: form.equipment_id.trim()
        ? Number(form.equipment_id)
        : null,
    };

    setSaving(true);

    try {
      const response = await fetch("/api/incidents", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to report incident.");
      }

      setForm({
        title: "",
        description: "",
        category: "",
        severity: "Medium",
        flight_id: "",
        equipment_id: "",
      });

      setOpen(false);

      if (onCreated) {
        await onCreated();
      }
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <button
        onClick={() => {
          setError("");
          setOpen(true);
        }}
        className="rounded-xl bg-[#8B7CFF] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#7665F2]"
      >
        + Report Incident
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4">
          <div className="my-8 w-full max-w-2xl rounded-2xl border border-white/10 bg-[#111421] p-6 shadow-2xl">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#A99EFF]">
                  Incident Management
                </p>
                <h2 className="mt-2 text-xl font-bold text-white">
                  Report New Incident
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Enter the incident information below.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={saving}
                className="rounded-lg px-3 py-2 text-gray-400 hover:bg-white/5 hover:text-white"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-2 block text-xs font-medium text-gray-400">
                  Incident Title *
                </label>
                <input
                  name="title"
                  value={form.title}
                  onChange={updateField}
                  required
                  minLength={3}
                  maxLength={200}
                  placeholder="Enter incident title"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-gray-400">
                  Description *
                </label>
                <textarea
                  name="description"
                  value={form.description}
                  onChange={updateField}
                  required
                  minLength={5}
                  maxLength={5000}
                  rows={4}
                  placeholder="Describe what happened..."
                  className={inputClass}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs font-medium text-gray-400">
                    Category *
                  </label>
                  <input
                    name="category"
                    value={form.category}
                    onChange={updateField}
                    required
                    minLength={2}
                    maxLength={100}
                    placeholder="e.g. Safety, Security, Technical"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-2 block text-xs font-medium text-gray-400">
                    Severity
                  </label>
                  <select
                    name="severity"
                    value={form.severity}
                    onChange={updateField}
                    className={inputClass}
                  >
                    {SEVERITIES.map((severity) => (
                      <option key={severity} value={severity}>
                        {severity}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-xs font-medium text-gray-400">
                    Flight ID (optional)
                  </label>
                  <input
                    name="flight_id"
                    type="number"
                    min="1"
                    value={form.flight_id}
                    onChange={updateField}
                    placeholder="Enter existing flight ID"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-2 block text-xs font-medium text-gray-400">
                    Equipment ID (optional)
                  </label>
                  <input
                    name="equipment_id"
                    type="number"
                    min="1"
                    value={form.equipment_id}
                    onChange={updateField}
                    placeholder="Enter existing equipment ID"
                    className={inputClass}
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-xl border border-red-400/20 bg-red-400/5 p-3 text-sm text-red-300">
                  {error}
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-3 border-t border-white/10 pt-5">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  disabled={saving}
                  className="rounded-xl border border-white/10 px-5 py-2.5 text-sm text-gray-300 hover:bg-white/5 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#8B7CFF] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#7665F2] disabled:opacity-50"
                >
                  {saving ? "Reporting..." : "Report Incident"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
