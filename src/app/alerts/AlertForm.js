
"use client";

import { useState } from "react";

const SEVERITIES = ["Low", "Medium", "High", "Critical"];

export default function AlertForm({ onClose, onSuccess }) {
  const [form, setForm] = useState({
    title: "",
    message: "",
    alert_type: "",
    severity: "Medium",
    incident_id: "",
    flight_id: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();

    try {
      setLoading(true);
      setError("");

      const payload = {
        title: form.title.trim(),
        message: form.message.trim(),
        alert_type: form.alert_type.trim(),
        severity: form.severity,
        incident_id: form.incident_id
          ? Number(form.incident_id)
          : null,
        flight_id: form.flight_id
          ? Number(form.flight_id)
          : null,
      };

      const response = await fetch("/api/alerts", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to create alert");
      }

      onSuccess();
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
            <h2 className="text-xl font-bold">Create New Alert</h2>
            <p className="mt-1 text-sm text-gray-400">
              Add an operational alert.
            </p>
          </div>

          <button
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
              Alert Title *
            </label>
            <input
              name="title"
              value={form.title}
              onChange={handleChange}
              required
              minLength={3}
              maxLength={200}
              placeholder="Enter alert title"
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-gray-300">
              Message *
            </label>
            <textarea
              name="message"
              value={form.message}
              onChange={handleChange}
              required
              minLength={3}
              maxLength={5000}
              rows={4}
              placeholder="Describe the alert..."
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm text-gray-300">
                Alert Type *
              </label>
              <input
                name="alert_type"
                value={form.alert_type}
                onChange={handleChange}
                required
                minLength={2}
                maxLength={100}
                placeholder="e.g. Security, Flight, Equipment"
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-gray-300">
                Severity
              </label>
              <select
                name="severity"
                value={form.severity}
                onChange={handleChange}
                className={inputClass}
              >
                {SEVERITIES.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm text-gray-300">
                Incident ID (optional)
              </label>
              <input
                type="number"
                name="incident_id"
                value={form.incident_id}
                onChange={handleChange}
                min="1"
                placeholder="Incident ID"
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-gray-300">
                Flight ID (optional)
              </label>
              <input
                type="number"
                name="flight_id"
                value={form.flight_id}
                onChange={handleChange}
                min="1"
                placeholder="Flight ID"
                className={inputClass}
              />
            </div>
          </div>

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
              {loading ? "Creating..." : "Create Alert"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
