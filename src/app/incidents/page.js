
"use client";

import { useCallback, useEffect, useState } from "react";
import IncidentForm from "./IncidentForm";
import IncidentDetails from "./IncidentDetails";
import AppSidebar from "../AppSidebar";
import usePermissions from "@/lib/usePermissions";

const STATUSES = [
  "Open",
  "Assigned",
  "In Progress",
  "Resolved",
  "Closed",
];

const SEVERITIES = ["Low", "Medium", "High", "Critical"];

function getStatusStyle(status) {
  const styles = {
    Open: "bg-blue-400/10 text-blue-300 border-blue-400/20",
    Assigned: "bg-violet-400/10 text-violet-300 border-violet-400/20",
    "In Progress": "bg-amber-400/10 text-amber-300 border-amber-400/20",
    Resolved: "bg-lime-400/10 text-lime-300 border-lime-400/20",
    Closed: "bg-gray-400/10 text-gray-300 border-gray-400/20",
  };

  return styles[status] || "bg-white/5 text-gray-300 border-white/10";
}

function getSeverityStyle(severity) {
  const styles = {
    Low: "bg-blue-400/10 text-blue-300 border-blue-400/20",
    Medium: "bg-amber-400/10 text-amber-300 border-amber-400/20",
    High: "bg-orange-400/10 text-orange-300 border-orange-400/20",
    Critical: "bg-red-400/10 text-red-300 border-red-400/20",
  };

  return styles[severity] || "bg-white/5 text-gray-300 border-white/10";
}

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

export default function IncidentsPage() {
  const { permissions } = usePermissions();
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [severity, setSeverity] = useState("");
  const [category, setCategory] = useState("");

  const [selectedIncident, setSelectedIncident] = useState(null);

  const fetchIncidents = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();

      if (search.trim()) params.set("search", search.trim());
      if (status) params.set("status", status);
      if (severity) params.set("severity", severity);
      if (category.trim()) params.set("category", category.trim());

      const response = await fetch(
        `/api/incidents?${params.toString()}`,
        {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load incidents.");
      }

      const data = result.data ?? result;
      setIncidents(data.incidents ?? result.incidents ?? []);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [search, status, severity, category]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchIncidents();
  }, [fetchIncidents]);

  const openCount = incidents.filter(
    (incident) => incident.status === "Open"
  ).length;

  const progressCount = incidents.filter(
    (incident) => incident.status === "In Progress"
  ).length;

  const criticalCount = incidents.filter(
    (incident) => incident.severity === "Critical"
  ).length;

  const categories = [...new Set(
    incidents.map((incident) => incident.category).filter(Boolean)
  )];

  const canCreateIncident = permissions.includes("incidents:create");
  const canManageIncident =
    permissions.includes("incidents:assign") ||
    permissions.includes("incidents:update") ||
    permissions.includes("incidents:escalate");

  return (
    <main className="min-h-screen bg-[#090B14] text-[#F0EFFA]">
      <div className="flex min-h-screen">
        <AppSidebar permissions={permissions} activeHref="/incidents" />

        <section className="min-w-0 flex-1">
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-5 py-5 md:px-9">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#A99EFF]">
                Airport Operations / Management
              </p>
              <h1 className="mt-2 text-2xl font-bold tracking-tight">
                Incident Management
              </h1>
              <p className="mt-1 text-sm text-gray-500">
                Report, monitor and manage airport incidents.
              </p>
            </div>

            <div className="flex items-center gap-3">
              {canCreateIncident && (
                <IncidentForm onCreated={fetchIncidents} />
              )}

              <button
                onClick={fetchIncidents}
                disabled={loading}
                className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-gray-200 transition hover:border-[#8B7CFF]/40 hover:bg-[#8B7CFF]/10 disabled:opacity-50"
              >
                {loading ? "Refreshing..." : "↻ Refresh"}
              </button>
            </div>
          </header>

          <div className="space-y-7 p-5 md:p-9">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                {
                  label: "Total Incidents",
                  value: incidents.length,
                  color: "text-white",
                  icon: "⚑",
                },
                {
                  label: "Open",
                  value: openCount,
                  color: "text-blue-300",
                  icon: "◷",
                },
                {
                  label: "In Progress",
                  value: progressCount,
                  color: "text-amber-300",
                  icon: "↗",
                },
                {
                  label: "Critical",
                  value: criticalCount,
                  color: "text-red-300",
                  icon: "!",
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl border border-white/10 bg-[#111421] p-5"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-gray-400">{item.label}</p>
                    <span className="text-lg text-[#A99EFF]">{item.icon}</span>
                  </div>
                  <p className={`mt-4 text-3xl font-bold ${item.color}`}>
                    {loading ? "—" : item.value}
                  </p>
                  <p className="mt-2 text-xs text-gray-600">
                    Current filtered results
                  </p>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#111421] p-5">
              <div className="mb-5">
                <h2 className="text-base font-semibold">Incident Directory</h2>
                <p className="mt-1 text-xs text-gray-500">
                  Search and filter incidents using live system data.
                </p>
              </div>

              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search title, description..."
                  className="rounded-xl border border-white/10 bg-[#0B0E18] px-4 py-3 text-sm text-white outline-none placeholder:text-gray-600 focus:border-[#8B7CFF]/60"
                />

                <select
                  value={status}
                  onChange={(event) => setStatus(event.target.value)}
                  className="rounded-xl border border-white/10 bg-[#0B0E18] px-4 py-3 text-sm text-gray-300 outline-none focus:border-[#8B7CFF]/60"
                >
                  <option value="">All statuses</option>
                  {STATUSES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>

                <select
                  value={severity}
                  onChange={(event) => setSeverity(event.target.value)}
                  className="rounded-xl border border-white/10 bg-[#0B0E18] px-4 py-3 text-sm text-gray-300 outline-none focus:border-[#8B7CFF]/60"
                >
                  <option value="">All severities</option>
                  {SEVERITIES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>

                <select
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  className="rounded-xl border border-white/10 bg-[#0B0E18] px-4 py-3 text-sm text-gray-300 outline-none focus:border-[#8B7CFF]/60"
                >
                  <option value="">All categories</option>
                  {categories.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              {(search || status || severity || category) && (
                <button
                  onClick={() => {
                    setSearch("");
                    setStatus("");
                    setSeverity("");
                    setCategory("");
                  }}
                  className="mt-3 text-xs text-[#A99EFF] hover:text-white"
                >
                  Clear filters
                </button>
              )}

              {error && (
                <div className="mt-5 rounded-xl border border-red-400/20 bg-red-400/5 p-4 text-sm text-red-300">
                  {error}
                  <button
                    onClick={fetchIncidents}
                    className="ml-3 underline"
                  >
                    Try again
                  </button>
                </div>
              )}

              <div className="mt-6 overflow-x-auto">
                <table className="w-full min-w-[950px] text-left">
                  <thead>
                    <tr className="border-b border-white/10 text-[10px] uppercase tracking-[0.15em] text-gray-500">
                      <th className="px-3 py-4 font-semibold">Incident</th>
                      <th className="px-3 py-4 font-semibold">Category</th>
                      <th className="px-3 py-4 font-semibold">Severity</th>
                      <th className="px-3 py-4 font-semibold">Status</th>
                      <th className="px-3 py-4 font-semibold">Reported By</th>
                      <th className="px-3 py-4 font-semibold">Assigned To</th>
                      <th className="px-3 py-4 font-semibold">Reported</th>
                      <th className="px-3 py-4 font-semibold">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-white/5">
                    {loading ? (
                      <tr>
                        <td colSpan="8" className="px-3 py-12 text-center text-sm text-gray-500">
                          Loading incident information...
                        </td>
                      </tr>
                    ) : incidents.length === 0 ? (
                      <tr>
                        <td colSpan="8" className="px-3 py-12 text-center">
                          <p className="text-sm font-medium text-gray-300">
                            No incidents found
                          </p>
                          <p className="mt-2 text-xs text-gray-600">
                            Try changing your search or filters.
                          </p>
                        </td>
                      </tr>
                    ) : (
                      incidents.map((incident) => (
                        <tr
                          key={incident.id}
                          className="transition hover:bg-white/[0.025]"
                        >
                          <td className="px-3 py-4">
                            <p className="max-w-[230px] truncate text-sm font-semibold text-[#C4BBFF]">
                              {incident.title}
                            </p>
                            <p className="mt-1 text-[10px] text-gray-600">
                              ID: {incident.id}
                            </p>
                          </td>

                          <td className="px-3 py-4 text-sm text-gray-300">
                            {incident.category}
                          </td>

                          <td className="px-3 py-4">
                            <span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-semibold ${getSeverityStyle(incident.severity)}`}>
                              {incident.severity}
                            </span>
                          </td>

                          <td className="px-3 py-4">
                            <span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-semibold ${getStatusStyle(incident.status)}`}>
                              {incident.status}
                            </span>
                          </td>

                          <td className="px-3 py-4 text-sm text-gray-400">
                            {incident.reporter_name || "—"}
                          </td>

                          <td className="px-3 py-4 text-sm text-gray-400">
                            {incident.assignee_name || "Unassigned"}
                          </td>

                          <td className="px-3 py-4 text-xs text-gray-400">
                            {formatDate(incident.created_at)}
                          </td>

                          <td className="px-3 py-4">
                            <button
                              onClick={() => setSelectedIncident(incident)}
                              className="rounded-lg border border-[#8B7CFF]/30 bg-[#8B7CFF]/10 px-3 py-2 text-xs font-semibold text-[#B5AAFF] hover:bg-[#8B7CFF]/20"
                            >
                              {canManageIncident ? "View / Manage" : "View"}
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 flex flex-wrap justify-between gap-2 border-t border-white/5 pt-4 text-xs text-gray-500">
                <span>
                  {loading ? "Loading..." : `Showing ${incidents.length} incident(s)`}
                </span>
                <span>Data synchronized with AeroWatch API</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-gray-600">
              <span>AeroWatch · Airport Operations Monitoring System</span>
              <span>Midnight Control Tower Interface</span>
            </div>
          </div>
        </section>
      </div>

      {selectedIncident && (
        <IncidentDetails
          incidentId={selectedIncident.id}
          permissions={permissions}
          onClose={() => setSelectedIncident(null)}
          onUpdated={fetchIncidents}
        />
      )}
    </main>
  );
}
