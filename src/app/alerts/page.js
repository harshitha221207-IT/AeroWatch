
"use client";

import { useCallback, useEffect, useState } from "react";
import AlertForm from "./AlertForm";
import AppSidebar from "../AppSidebar";
import usePermissions from "@/lib/usePermissions";

const SEVERITIES = ["Low", "Medium", "High", "Critical"];

function getSeverityStyle(severity) {
  const styles = {
    Low: "bg-blue-500/10 text-blue-300 border-blue-500/20",
    Medium: "bg-yellow-500/10 text-yellow-300 border-yellow-500/20",
    High: "bg-orange-500/10 text-orange-300 border-orange-500/20",
    Critical: "bg-red-500/10 text-red-300 border-red-500/20",
  };

  return styles[severity] || "bg-white/10 text-gray-300 border-white/10";
}

export default function AlertsPage() {
  const { permissions } = usePermissions();
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showForm, setShowForm] = useState(false);

  const [search, setSearch] = useState("");
  const [severity, setSeverity] = useState("");
  const [alertType, setAlertType] = useState("");
  const [readStatus, setReadStatus] = useState("");

  const fetchAlerts = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams();

      if (search.trim()) params.set("search", search.trim());
      if (severity) params.set("severity", severity);
      if (alertType) params.set("alert_type", alertType);
      if (readStatus) params.set("is_read", readStatus);

      const response = await fetch(`/api/alerts?${params.toString()}`, {
        credentials: "include",
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to load alerts");
      }

      setAlerts(data.alerts || []);
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, [search, severity, alertType, readStatus]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchAlerts();
  }, [fetchAlerts]);

  async function updateReadStatus(alertId, isRead) {
    try {
      setError("");
      setSuccess("");

      const response = await fetch(`/api/alerts/${alertId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_read: isRead }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to update alert");
      }

      setSuccess(
        isRead
          ? "Alert acknowledged successfully."
          : "Alert marked as unread."
      );

      await fetchAlerts();
    } catch (err) {
      setError(err.message || "Failed to update alert");
    }
  }

  const totalAlerts = alerts.length;
  const unreadAlerts = alerts.filter((a) => !a.is_read).length;
  const readAlerts = alerts.filter((a) => a.is_read).length;
  const criticalAlerts = alerts.filter(
    (a) => a.severity === "Critical"
  ).length;

  const canManageAlerts = permissions.includes("alerts:manage");
  const canAcknowledgeAlerts = permissions.includes(
    "alerts:acknowledge"
  );

  return (
    <main className="min-h-screen bg-[#090B14] text-[#F0EFFA]">
      <div className="flex min-h-screen">
        <AppSidebar permissions={permissions} activeHref="/alerts" />

        <section className="min-w-0 flex-1 p-5 sm:p-8">
          <div className="mx-auto max-w-7xl">
            <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm text-[#8B7CFF]">
                  OPERATIONS MANAGEMENT
                </p>
                <h2 className="mt-2 text-3xl font-bold">
                  Alerts Management
                </h2>
                <p className="mt-2 text-sm text-gray-400">
                  Monitor, manage and acknowledge airport alerts.
                </p>
              </div>

              {canManageAlerts && (
                <button
                  onClick={() => setShowForm(true)}
                  className="rounded-xl bg-[#8B7CFF] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#7665ED]"
                >
                  + Create Alert
                </button>
              )}
            </div>

            {error && (
              <div className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
                {error}
              </div>
            )}

            {success && (
              <div className="mb-5 rounded-xl border border-green-500/20 bg-green-500/10 p-4 text-sm text-green-300">
                {success}
              </div>
            )}

            <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                ["Total Alerts", totalAlerts, "text-white"],
                ["Unread Alerts", unreadAlerts, "text-yellow-300"],
                ["Acknowledged", readAlerts, "text-green-300"],
                ["Critical Alerts", criticalAlerts, "text-red-300"],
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

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search alerts..."
                  className="rounded-xl border border-white/10 bg-[#090B14] px-4 py-3 text-sm outline-none focus:border-[#8B7CFF]"
                />

                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value)}
                  className="rounded-xl border border-white/10 bg-[#090B14] px-4 py-3 text-sm outline-none"
                >
                  <option value="">All Severities</option>
                  {SEVERITIES.map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>

                <input
                  value={alertType}
                  onChange={(e) => setAlertType(e.target.value)}
                  placeholder="Filter by alert type"
                  className="rounded-xl border border-white/10 bg-[#090B14] px-4 py-3 text-sm outline-none focus:border-[#8B7CFF]"
                />

                <select
                  value={readStatus}
                  onChange={(e) => setReadStatus(e.target.value)}
                  className="rounded-xl border border-white/10 bg-[#090B14] px-4 py-3 text-sm outline-none"
                >
                  <option value="">All Read Statuses</option>
                  <option value="false">Unread</option>
                  <option value="true">Acknowledged</option>
                </select>
              </div>

              <button
                onClick={() => {
                  setSearch("");
                  setSeverity("");
                  setAlertType("");
                  setReadStatus("");
                }}
                className="mt-4 text-sm text-[#A99EFF] hover:text-white"
              >
                Clear filters
              </button>
            </div>

            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#111421]">
              <div className="flex flex-col justify-between gap-3 border-b border-white/10 p-5 sm:flex-row sm:items-center">
                <div>
                  <h3 className="font-semibold">Alert Records</h3>
                  <p className="mt-1 text-xs text-gray-500">
                    {alerts.length} alert(s) found
                  </p>
                </div>

                <button
                  onClick={fetchAlerts}
                  className="rounded-lg border border-white/10 px-4 py-2 text-sm text-gray-300 hover:bg-white/5"
                >
                  Refresh
                </button>
              </div>

              {loading ? (
                <div className="p-10 text-center text-gray-400">
                  Loading alerts...
                </div>
              ) : alerts.length === 0 ? (
                <div className="p-10 text-center text-gray-400">
                  No alerts found.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[850px] text-left text-sm">
                    <thead className="bg-white/[0.03] text-xs uppercase text-gray-500">
                      <tr>
                        <th className="px-5 py-4">Alert</th>
                        <th className="px-5 py-4">Type</th>
                        <th className="px-5 py-4">Severity</th>
                        <th className="px-5 py-4">Related To</th>
                        <th className="px-5 py-4">Date</th>
                        <th className="px-5 py-4">Status</th>
                        <th className="px-5 py-4">Action</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-white/5">
                      {alerts.map((alert) => (
                        <tr key={alert.id} className="hover:bg-white/[0.02]">
                          <td className="max-w-xs px-5 py-4">
                            <p className="font-semibold">{alert.title}</p>
                            <p className="mt-1 line-clamp-2 text-xs text-gray-500">
                              {alert.message}
                            </p>
                          </td>

                          <td className="px-5 py-4 text-gray-300">
                            {alert.alert_type}
                          </td>

                          <td className="px-5 py-4">
                            <span className={`rounded-full border px-3 py-1 text-xs ${getSeverityStyle(alert.severity)}`}>
                              {alert.severity}
                            </span>
                          </td>

                          <td className="px-5 py-4 text-gray-400">
                            {alert.incident_title && (
                              <p>Incident: {alert.incident_title}</p>
                            )}
                            {alert.flight_number && (
                              <p>Flight: {alert.flight_number}</p>
                            )}
                            {!alert.incident_title && !alert.flight_number && "—"}
                          </td>

                          <td className="whitespace-nowrap px-5 py-4 text-gray-400">
                            {alert.created_at
                              ? new Date(alert.created_at).toLocaleString()
                              : "—"}
                          </td>

                          <td className="px-5 py-4">
                            <span className={`rounded-full px-3 py-1 text-xs ${
                              alert.is_read
                                ? "bg-green-500/10 text-green-300"
                                : "bg-yellow-500/10 text-yellow-300"
                            }`}>
                              {alert.is_read ? "Acknowledged" : "Unread"}
                            </span>
                          </td>

                          <td className="px-5 py-4">
                            {(alert.is_read
                              ? canManageAlerts
                              : canAcknowledgeAlerts) && (
                              <button
                                onClick={() =>
                                  updateReadStatus(alert.id, !alert.is_read)
                                }
                                className={`whitespace-nowrap rounded-lg px-3 py-2 text-xs font-medium ${
                                  alert.is_read
                                    ? "border border-white/10 text-gray-300 hover:bg-white/5"
                                    : "bg-[#8B7CFF] text-white hover:bg-[#7665ED]"
                                }`}
                              >
                                {alert.is_read
                                  ? "Mark Unread"
                                  : "Acknowledge"}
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

      {showForm && canManageAlerts && (
        <AlertForm
          onClose={() => setShowForm(false)}
          onSuccess={() => {
            setShowForm(false);
            setSuccess("Alert created successfully.");
            fetchAlerts();
          }}
        />
      )}
    </main>
  );
}
