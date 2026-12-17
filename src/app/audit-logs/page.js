
"use client";

import { useCallback, useEffect, useState } from "react";
import AppSidebar from "../AppSidebar";
import usePermissions from "@/lib/usePermissions";

const LIMIT = 50;

const NAV_ITEMS = [
  { name: "Dashboard", href: "/dashboard" },
  { name: "Flights", href: "/flights" },
  { name: "Gates", href: "/gates" },
  { name: "Equipment", href: "/equipment" },
  { name: "Incidents", href: "/incidents" },
  { name: "Alerts", href: "/alerts" },
  { name: "Users", href: "/users" },
  { name: "Audit Logs", href: "/audit-logs" },
  { name: "Reports", href: "/reports" },
];

export default function AuditLogsPage() {
  const {
    permissions,
    loading: permissionLoading,
    error: permissionError,
  } = usePermissions();
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [filters, setFilters] = useState({
    user_id: "",
    action: "",
    entity_type: "",
    from: "",
    to: "",
  });

  const [appliedFilters, setAppliedFilters] = useState({
    user_id: "",
    action: "",
    entity_type: "",
    from: "",
    to: "",
  });

  const [offset, setOffset] = useState(0);
  const [selectedLog, setSelectedLog] = useState(null);

  const canViewAuditLogs = permissions.includes("audit_logs:view");

  const fetchLogs = useCallback(async () => {
    if (!canViewAuditLogs) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams();
      params.set("limit", String(LIMIT));
      params.set("offset", String(offset));

      Object.entries(appliedFilters).forEach(([key, value]) => {
        if (!value) return;

        if (key === "from") {
          params.set(key, `${value}T00:00:00`);
        } else if (key === "to") {
          params.set(key, `${value}T23:59:59`);
        } else {
          params.set(key, value.trim());
        }
      });

      const response = await fetch(
        `/api/audit-logs?${params.toString()}`,
        {
          method: "GET",
          credentials: "include",
        }
      );

      const result = await response.json();
      const data = result.data ?? result;

      if (!response.ok || result.success === false) {
        throw new Error(result.message || "Failed to load audit logs");
      }

      setLogs(data.audit_logs || []);
      setTotal(data.total || 0);
    } catch (err) {
      setError(err.message || "Something went wrong");
      setLogs([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [appliedFilters, offset, canViewAuditLogs]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchLogs();
  }, [fetchLogs]);

  function handleFilterChange(event) {
    const { name, value } = event.target;

    setFilters((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function applyFilters(event) {
    event.preventDefault();
    setOffset(0);
    setAppliedFilters({ ...filters });
  }

  function clearFilters() {
    const emptyFilters = {
      user_id: "",
      action: "",
      entity_type: "",
      from: "",
      to: "",
    };

    setFilters(emptyFilters);
    setOffset(0);
    setAppliedFilters(emptyFilters);
  }

  function formatDate(date) {
    if (!date) return "—";

    return new Date(date).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  }

  function getActionStyle(action = "") {
    const value = action.toLowerCase();

    if (value.includes("delete") || value.includes("deactiv")) {
      return "bg-red-500/10 text-red-400 border-red-500/20";
    }

    if (value.includes("create") || value.includes("add")) {
      return "bg-lime-400/10 text-lime-300 border-lime-400/20";
    }

    if (value.includes("update") || value.includes("edit")) {
      return "bg-violet-400/10 text-violet-300 border-violet-400/20";
    }

    return "bg-white/5 text-gray-300 border-white/10";
  }

  const currentPage = Math.floor(offset / LIMIT) + 1;
  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  return (
    <main className="min-h-screen bg-[#090B14] text-[#F0EFFA]">
      <div className="flex min-h-screen">
        <AppSidebar permissions={permissions} activeHref="/audit-logs" />

        {/* Main Content */}
        <section className="min-w-0 flex-1 p-5 md:p-8">
          {/* Header */}
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="mb-2 text-sm text-gray-500">
                Dashboard / Audit Logs
              </p>
              <h2 className="text-3xl font-bold">Audit Logs</h2>
              <p className="mt-2 text-sm text-gray-400">
                Monitor and review system activities and user actions.
              </p>
            </div>

            <button
              onClick={fetchLogs}
              disabled={loading}
              className="rounded-xl border border-white/10 bg-[#111421] px-5 py-3 text-sm text-gray-200 transition hover:bg-white/10 disabled:opacity-50"
            >
              {loading ? "Refreshing..." : "Refresh Logs"}
            </button>
          </div>

          {/* Statistics */}
          <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-[#111421] p-5">
              <p className="text-sm text-gray-400">Total Audit Records</p>
              <p className="mt-3 text-3xl font-bold text-[#A99EFF]">
                {total.toLocaleString("en-IN")}
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#111421] p-5">
              <p className="text-sm text-gray-400">Records on This Page</p>
              <p className="mt-3 text-3xl font-bold text-lime-300">
                {logs.length}
              </p>
            </div>
          </div>

          {/* Filters */}
          <form
            onSubmit={applyFilters}
            className="mb-6 rounded-2xl border border-white/10 bg-[#111421] p-5"
          >
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-lg font-semibold">Filter Audit Records</h3>
              <button
                type="button"
                onClick={clearFilters}
                className="text-sm text-[#A99EFF] hover:text-white"
              >
                Clear filters
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <div>
                <label className="mb-2 block text-sm text-gray-400">
                  User ID
                </label>
                <input
                  type="number"
                  min="1"
                  name="user_id"
                  value={filters.user_id}
                  onChange={handleFilterChange}
                  placeholder="Enter user ID"
                  className="w-full rounded-xl border border-white/10 bg-[#090B14] px-4 py-3 text-sm outline-none focus:border-[#8B7CFF]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-gray-400">
                  Action
                </label>
                <input
                  name="action"
                  value={filters.action}
                  onChange={handleFilterChange}
                  placeholder="e.g. CREATE, UPDATE, DELETE"
                  className="w-full rounded-xl border border-white/10 bg-[#090B14] px-4 py-3 text-sm outline-none focus:border-[#8B7CFF]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-gray-400">
                  Entity Type
                </label>
                <input
                  name="entity_type"
                  value={filters.entity_type}
                  onChange={handleFilterChange}
                  placeholder="e.g. flight, gate, user"
                  className="w-full rounded-xl border border-white/10 bg-[#090B14] px-4 py-3 text-sm outline-none focus:border-[#8B7CFF]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-gray-400">
                  From Date
                </label>
                <input
                  type="date"
                  name="from"
                  value={filters.from}
                  onChange={handleFilterChange}
                  className="w-full rounded-xl border border-white/10 bg-[#090B14] px-4 py-3 text-sm text-gray-200 outline-none focus:border-[#8B7CFF]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-gray-400">
                  To Date
                </label>
                <input
                  type="date"
                  name="to"
                  value={filters.to}
                  onChange={handleFilterChange}
                  className="w-full rounded-xl border border-white/10 bg-[#090B14] px-4 py-3 text-sm text-gray-200 outline-none focus:border-[#8B7CFF]"
                />
              </div>
            </div>

            <button
              type="submit"
              className="mt-5 rounded-xl bg-[#8B7CFF] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#7868ed]"
            >
              Apply Filters
            </button>
          </form>

          {/* Error */}
          {error && (
            <div className="mb-6 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
              {error}
            </div>
          )}

          {permissionError && (
            <div className="mb-6 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
              {permissionError}
            </div>
          )}

          {!permissionLoading &&
            !canViewAuditLogs &&
            !permissionError && (
              <div className="mb-6 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
                Your role does not have permission to view audit logs.
              </div>
            )}

          {/* Audit Table */}
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#111421]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 p-5">
              <h3 className="text-lg font-semibold">Activity History</h3>
              <span className="text-xs text-gray-500">
                Showing {logs.length} of {total} records
              </span>
            </div>

            {loading ? (
              <div className="p-12 text-center text-sm text-gray-400">
                Loading audit records...
              </div>
            ) : logs.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-lg font-medium text-gray-300">
                  No audit records found
                </p>
                <p className="mt-2 text-sm text-gray-500">
                  Try changing or clearing your filters.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1000px] text-left text-sm">
                  <thead className="border-b border-white/10 bg-white/[0.02] text-xs uppercase tracking-wider text-gray-500">
                    <tr>
                      <th className="px-5 py-4">ID</th>
                      <th className="px-5 py-4">User</th>
                      <th className="px-5 py-4">Action</th>
                      <th className="px-5 py-4">Entity</th>
                      <th className="px-5 py-4">Entity ID</th>
                      <th className="px-5 py-4">IP Address</th>
                      <th className="px-5 py-4">Date & Time</th>
                      <th className="px-5 py-4">Details</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-white/5">
                    {logs.map((log) => (
                      <tr
                        key={log.id}
                        className="transition hover:bg-white/[0.03]"
                      >
                        <td className="px-5 py-4 text-gray-400">
                          #{log.id}
                        </td>

                        <td className="px-5 py-4">
                          <p className="font-medium text-gray-200">
                            {log.user_name || "System / Unknown"}
                          </p>
                          <p className="mt-1 text-xs text-gray-500">
                            {log.user_email || `User ID: ${log.user_id ?? "—"}`}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex rounded-lg border px-3 py-1 text-xs font-medium ${getActionStyle(log.action)}`}
                          >
                            {log.action}
                          </span>
                        </td>

                        <td className="px-5 py-4 text-gray-300">
                          {log.entity_type || "—"}
                        </td>

                        <td className="px-5 py-4 text-gray-400">
                          {log.entity_id ?? "—"}
                        </td>

                        <td className="px-5 py-4 text-gray-400">
                          {log.ip_address || "—"}
                        </td>

                        <td className="px-5 py-4 text-gray-400">
                          {formatDate(log.created_at)}
                        </td>

                        <td className="px-5 py-4">
                          <button
                            onClick={() => setSelectedLog(log)}
                            className="rounded-lg border border-white/10 px-3 py-2 text-xs text-[#A99EFF] hover:bg-white/5"
                          >
                            View Details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 p-5">
              <p className="text-sm text-gray-500">
                Page {currentPage} of {totalPages}
              </p>

              <div className="flex gap-2">
                <button
                  disabled={offset === 0 || loading}
                  onClick={() => setOffset((previous) => Math.max(0, previous - LIMIT))}
                  className="rounded-lg border border-white/10 px-4 py-2 text-sm text-gray-300 hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  Previous
                </button>

                <button
                  disabled={offset + LIMIT >= total || loading}
                  onClick={() => setOffset((previous) => previous + LIMIT)}
                  className="rounded-lg border border-white/10 px-4 py-2 text-sm text-gray-300 hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Details Modal */}
      {selectedLog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setSelectedLog(null)}
        >
          <div
            className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/10 bg-[#111421] p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-6 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-xl font-bold">Audit Record Details</h3>
                <p className="mt-1 text-sm text-gray-500">
                  Record #{selectedLog.id}
                </p>
              </div>

              <button
                onClick={() => setSelectedLog(null)}
                className="rounded-lg px-3 py-2 text-gray-400 hover:bg-white/10 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[
                ["User", selectedLog.user_name || "System / Unknown"],
                ["Email", selectedLog.user_email || "—"],
                ["User ID", selectedLog.user_id ?? "—"],
                ["Action", selectedLog.action],
                ["Entity Type", selectedLog.entity_type],
                ["Entity ID", selectedLog.entity_id ?? "—"],
                ["IP Address", selectedLog.ip_address || "—"],
                ["Date & Time", formatDate(selectedLog.created_at)],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-xl border border-white/10 bg-[#090B14] p-4"
                >
                  <p className="text-xs text-gray-500">{label}</p>
                  <p className="mt-2 break-words text-sm font-medium text-gray-200">
                    {value}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-4 rounded-xl border border-white/10 bg-[#090B14] p-4">
              <p className="mb-3 text-xs text-gray-500">Activity Details</p>
              <pre className="whitespace-pre-wrap break-words text-sm leading-6 text-gray-300">
                {selectedLog.details || "No additional details available."}
              </pre>
            </div>

            <button
              onClick={() => setSelectedLog(null)}
              className="mt-6 w-full rounded-xl bg-[#8B7CFF] px-5 py-3 text-sm font-semibold text-white hover:bg-[#7868ed]"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
