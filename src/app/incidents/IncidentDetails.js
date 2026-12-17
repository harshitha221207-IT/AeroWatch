
"use client";

import { useCallback, useEffect, useState } from "react";

const STATUSES = [
  "Open",
  "Assigned",
  "In Progress",
  "Resolved",
  "Closed",
];

const SEVERITIES = ["Low", "Medium", "High", "Critical"];

const inputClass =
  "w-full rounded-xl border border-white/10 bg-[#0B0E18] px-3 py-2.5 text-sm text-white outline-none focus:border-[#8B7CFF]/60";

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getStatusStyle(status) {
  const styles = {
    Open: "bg-blue-400/10 text-blue-300",
    Assigned: "bg-violet-400/10 text-violet-300",
    "In Progress": "bg-amber-400/10 text-amber-300",
    Resolved: "bg-lime-400/10 text-lime-300",
    Closed: "bg-gray-400/10 text-gray-300",
  };

  return styles[status] || "bg-white/5 text-gray-300";
}

function getSeverityStyle(severity) {
  const styles = {
    Low: "bg-blue-400/10 text-blue-300",
    Medium: "bg-amber-400/10 text-amber-300",
    High: "bg-orange-400/10 text-orange-300",
    Critical: "bg-red-400/10 text-red-300",
  };

  return styles[severity] || "bg-white/5 text-gray-300";
}

export default function IncidentDetails({
  incidentId,
  permissions,
  onClose,
  onUpdated,
}) {
  const [incident, setIncident] = useState(null);
  const [updates, setUpdates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [assignedTo, setAssignedTo] = useState("");
  const [status, setStatus] = useState("");
  const [severity, setSeverity] = useState("");
  const [updateMessage, setUpdateMessage] = useState("");

  const canAssign = permissions.includes("incidents:assign");
  const canUpdate = permissions.includes("incidents:update");
  const canClose = permissions.includes("incidents:close");
  const canEscalate = permissions.includes("incidents:escalate");
  const canManage = canAssign || canUpdate || canEscalate;
  const statusOptions =
    canClose
      ? STATUSES
      : STATUSES.filter((item) => item !== "Closed");

  const fetchDetails = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [incidentResponse, updatesResponse] = await Promise.all([
        fetch(`/api/incidents/${incidentId}`, {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        }),
        fetch(`/api/incidents/${incidentId}/updates`, {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        }),
      ]);

      const incidentResult = await incidentResponse.json();
      const updatesResult = await updatesResponse.json();

      if (!incidentResponse.ok || !incidentResult.success) {
        throw new Error(
          incidentResult.message || "Unable to load incident details."
        );
      }

      if (!updatesResponse.ok || !updatesResult.success) {
        throw new Error(
          updatesResult.message || "Unable to load incident history."
        );
      }

      const incidentData = incidentResult.data ?? incidentResult;
      const updatesData = updatesResult.data ?? updatesResult;

      const currentIncident =
        incidentData.incident ?? incidentResult.incident;

      setIncident(currentIncident);
      setUpdates(updatesData.updates ?? updatesResult.updates ?? []);

      setAssignedTo(
        currentIncident.assigned_to
          ? String(currentIncident.assigned_to)
          : ""
      );

      setStatus(currentIncident.status);
      setSeverity(currentIncident.severity);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [incidentId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchDetails();
  }, [fetchDetails]);

  async function updateIncident(payload) {
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`/api/incidents/${incidentId}`, {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...payload,
          ...(updateMessage.trim()
            ? { update_message: updateMessage.trim() }
            : {}),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to update incident.");
      }

      setUpdateMessage("");
      setSuccess("Incident updated successfully.");

      await fetchDetails();

      if (onUpdated) {
        await onUpdated();
      }
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAssignment(event) {
    event.preventDefault();

    if (
      assignedTo.trim() &&
      (!Number.isInteger(Number(assignedTo)) || Number(assignedTo) <= 0)
    ) {
      setError("Assignee ID must be a positive number.");
      return;
    }

    await updateIncident({
      assigned_to: assignedTo.trim() ? Number(assignedTo) : null,
    });
  }

  async function handleStatusUpdate(event) {
    event.preventDefault();

    if (!status) {
      setError("Please select a status.");
      return;
    }

    await updateIncident({ status });
  }

  async function handleSeverityUpdate(event) {
    event.preventDefault();

    if (!severity) {
      setError("Please select a severity.");
      return;
    }

    await updateIncident({ severity });
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/75 p-4">
      <div className="my-8 w-full max-w-4xl rounded-2xl border border-white/10 bg-[#111421] shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 p-6">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#A99EFF]">
              Incident Management
            </p>
            <h2 className="mt-2 text-xl font-bold text-white">
              {loading ? "Loading incident..." : incident?.title || "Incident Details"}
            </h2>
            {incident && (
              <p className="mt-1 text-xs text-gray-500">
                Incident ID: {incident.id}
              </p>
            )}
          </div>

          <button
            onClick={onClose}
            className="rounded-lg px-3 py-2 text-gray-400 hover:bg-white/5 hover:text-white"
          >
            ✕
          </button>
        </div>

        <div className="max-h-[75vh] space-y-6 overflow-y-auto p-6">
          {loading ? (
            <p className="py-12 text-center text-sm text-gray-500">
              Loading incident information...
            </p>
          ) : error && !incident ? (
            <div className="rounded-xl border border-red-400/20 bg-red-400/5 p-4 text-sm text-red-300">
              {error}
              <button
                onClick={fetchDetails}
                className="ml-3 underline"
              >
                Try again
              </button>
            </div>
          ) : incident ? (
            <>
              {error && (
                <div className="rounded-xl border border-red-400/20 bg-red-400/5 p-3 text-sm text-red-300">
                  {error}
                </div>
              )}

              {success && (
                <div className="rounded-xl border border-lime-400/20 bg-lime-400/5 p-3 text-sm text-lime-300">
                  {success}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${getStatusStyle(incident.status)}`}>
                  {incident.status}
                </span>

                <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${getSeverityStyle(incident.severity)}`}>
                  {incident.severity} Severity
                </span>
              </div>

              <section className="rounded-xl border border-white/10 bg-[#0B0E18] p-5">
                <h3 className="mb-4 text-sm font-semibold text-white">
                  Incident Information
                </h3>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-gray-500">Category</p>
                    <p className="mt-1 text-sm text-gray-200">
                      {incident.category}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">Reported By</p>
                    <p className="mt-1 text-sm text-gray-200">
                      {incident.reporter_name || "—"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">Flight</p>
                    <p className="mt-1 text-sm text-gray-200">
                      {incident.flight_number || "Not linked"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">Equipment</p>
                    <p className="mt-1 text-sm text-gray-200">
                      {incident.equipment_name || "Not linked"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">Assigned To</p>
                    <p className="mt-1 text-sm text-gray-200">
                      {incident.assignee_name || "Unassigned"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">Reported On</p>
                    <p className="mt-1 text-sm text-gray-200">
                      {formatDate(incident.created_at)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">Last Updated</p>
                    <p className="mt-1 text-sm text-gray-200">
                      {formatDate(incident.updated_at)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">Resolved On</p>
                    <p className="mt-1 text-sm text-gray-200">
                      {formatDate(incident.resolved_at)}
                    </p>
                  </div>
                </div>

                <div className="mt-5 border-t border-white/10 pt-5">
                  <p className="text-xs text-gray-500">Description</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-300">
                    {incident.description}
                  </p>
                </div>
              </section>

              {canManage && (
              <section className="rounded-xl border border-white/10 bg-[#0B0E18] p-5">
                <h3 className="text-sm font-semibold text-white">
                  Manage Incident
                </h3>

                <p className="mt-1 text-xs text-gray-500">
                  Add an optional update message before saving a change.
                </p>

                {canUpdate && (
                <div className="mt-4">
                  <label className="mb-2 block text-xs font-medium text-gray-400">
                    Update Message (optional)
                  </label>
                  <textarea
                    rows={2}
                    minLength={3}
                    maxLength={1000}
                    value={updateMessage}
                    onChange={(event) => setUpdateMessage(event.target.value)}
                    placeholder="Describe the action or progress..."
                    className={inputClass}
                  />
                </div>
                )}

                {canAssign && (
                <form
                  onSubmit={handleAssignment}
                  className="mt-5 grid gap-3 border-t border-white/10 pt-5 sm:grid-cols-[1fr_auto]"
                >
                  <div>
                    <label className="mb-2 block text-xs font-medium text-gray-400">
                      Assign To User ID
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={assignedTo}
                      onChange={(event) => setAssignedTo(event.target.value)}
                      placeholder="Enter user ID"
                      className={inputClass}
                    />
                    <p className="mt-1 text-[10px] text-gray-600">
                      Leave empty to unassign this incident.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    className="self-start rounded-xl border border-[#8B7CFF]/30 bg-[#8B7CFF]/10 px-5 py-3 text-sm font-semibold text-[#B5AAFF] hover:bg-[#8B7CFF]/20 disabled:opacity-50 sm:mt-6"
                  >
                    {saving ? "Saving..." : "Save Assignment"}
                  </button>
                </form>
                )}

                {(canUpdate || canClose) && (
                <form
                  onSubmit={handleStatusUpdate}
                  className="mt-5 grid gap-3 border-t border-white/10 pt-5 sm:grid-cols-[1fr_auto]"
                >
                  <div>
                    <label className="mb-2 block text-xs font-medium text-gray-400">
                      Incident Status
                    </label>
                    <select
                      value={status}
                      onChange={(event) => setStatus(event.target.value)}
                      className={inputClass}
                    >
                      {statusOptions.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={saving || status === incident.status}
                    className="self-start rounded-xl border border-[#8B7CFF]/30 bg-[#8B7CFF]/10 px-5 py-3 text-sm font-semibold text-[#B5AAFF] hover:bg-[#8B7CFF]/20 disabled:opacity-50 sm:mt-6"
                  >
                    {saving ? "Saving..." : "Update Status"}
                  </button>
                </form>
                )}

                {canEscalate && (
                <form
                  onSubmit={handleSeverityUpdate}
                  className="mt-5 grid gap-3 border-t border-white/10 pt-5 sm:grid-cols-[1fr_auto]"
                >
                  <div>
                    <label className="mb-2 block text-xs font-medium text-gray-400">
                      Incident Severity
                    </label>
                    <select
                      value={severity}
                      onChange={(event) => setSeverity(event.target.value)}
                      className={inputClass}
                    >
                      {SEVERITIES.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={saving || severity === incident.severity}
                    className="self-start rounded-xl border border-[#8B7CFF]/30 bg-[#8B7CFF]/10 px-5 py-3 text-sm font-semibold text-[#B5AAFF] hover:bg-[#8B7CFF]/20 disabled:opacity-50 sm:mt-6"
                  >
                    {saving ? "Saving..." : "Update Severity"}
                  </button>
                </form>
                )}
              </section>
              )}

              <section className="rounded-xl border border-white/10 bg-[#0B0E18] p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      Incident History
                    </h3>
                    <p className="mt-1 text-xs text-gray-500">
                      Record of updates and actions.
                    </p>
                  </div>

                  <button
                    onClick={fetchDetails}
                    disabled={loading}
                    className="text-xs text-[#A99EFF] hover:text-white"
                  >
                    ↻ Refresh History
                  </button>
                </div>

                {updates.length === 0 ? (
                  <p className="py-8 text-center text-sm text-gray-500">
                    No history available.
                  </p>
                ) : (
                  <div className="mt-5 space-y-4">
                    {updates.map((item) => (
                      <div
                        key={item.id}
                        className="relative border-l border-[#8B7CFF]/30 pb-2 pl-5"
                      >
                        <span className="absolute -left-[5px] top-1 h-2.5 w-2.5 rounded-full bg-[#8B7CFF]" />

                        <p className="text-sm font-medium text-gray-200">
                          {item.update_message}
                        </p>

                        <p className="mt-1 text-xs text-gray-500">
                          {item.updated_by_name || "System"} · {formatDate(item.created_at)}
                        </p>

                        {(item.previous_status || item.new_status) && (
                          <p className="mt-2 text-xs text-gray-400">
                            {item.previous_status || "New"} → {item.new_status || "—"}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          ) : null}
        </div>

        <div className="flex justify-end border-t border-white/10 p-5">
          <button
            onClick={onClose}
            className="rounded-xl border border-white/10 px-5 py-2.5 text-sm text-gray-300 hover:bg-white/5"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
