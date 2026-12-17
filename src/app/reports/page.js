
"use client";

import { useCallback, useEffect, useState } from "react";
import AppSidebar from "../AppSidebar";
import usePermissions from "@/lib/usePermissions";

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

const REPORT_SECTIONS = [
  { key: "flights", title: "Flight Status", color: "text-violet-300" },
  { key: "incidents", title: "Incident Status", color: "text-red-300" },
  { key: "equipment", title: "Equipment Status", color: "text-lime-300" },
  { key: "gates", title: "Gate Status", color: "text-sky-300" },
  { key: "alerts", title: "Alert Status", color: "text-orange-300" },
  {
    key: "incidents_by_severity",
    title: "Incidents by Severity",
    color: "text-red-300",
  },
  {
    key: "incidents_by_category",
    title: "Incidents by Category",
    color: "text-violet-300",
  },
];

function formatDate(date) {
  if (!date) return "—";

  return new Date(date).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function StatCard({ title, value, color }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#111421] p-5">
      <p className="text-sm text-gray-400">{title}</p>
      <p className={`mt-3 text-3xl font-bold ${color}`}>
        {Number(value || 0).toLocaleString("en-IN")}
      </p>
    </div>
  );
}

function ReportTable({ title, rows, color }) {
  const total = rows.reduce(
    (sum, item) => sum + Number(item.count || 0),
    0
  );

  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#111421]">
      <div className="flex items-center justify-between border-b border-white/10 p-5">
        <h3 className={`font-semibold ${color}`}>{title}</h3>
        <span className="rounded-lg bg-white/5 px-3 py-1 text-xs text-gray-400">
          Total: {total}
        </span>
      </div>

      {rows.length === 0 ? (
        <p className="p-6 text-sm text-gray-500">
          No records available for this period.
        </p>
      ) : (
        <div className="p-5">
          <div className="mb-3 grid grid-cols-2 gap-3 text-xs uppercase tracking-wider text-gray-500">
            <span>Category</span>
            <span className="text-right">Count</span>
          </div>

          <div className="space-y-4">
            {rows.map((item, index) => {
              const percentage =
                total > 0
                  ? (Number(item.count) / total) * 100
                  : 0;

              return (
                <div key={`${item.category}-${index}`}>
                  <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                    <span className="text-gray-300">
                      {item.category || "Uncategorized"}
                    </span>
                    <span className="font-semibold text-white">
                      {Number(item.count).toLocaleString("en-IN")}
                    </span>
                  </div>

                  <div className="h-2 overflow-hidden rounded-full bg-white/5">
                    <div
                      className="h-full rounded-full bg-[#8B7CFF] transition-all"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ReportsPage() {
  const {
    permissions,
    loading: permissionLoading,
    error: permissionError,
  } = usePermissions();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");

  const [filters, setFilters] = useState({
    from: "",
    to: "",
  });

  const [appliedFilters, setAppliedFilters] = useState({
    from: "",
    to: "",
  });

  const canViewReports = permissions.includes("reports:view");
  const canExportReports = permissions.includes("reports:export");

  const fetchReport = useCallback(async () => {
    if (!canViewReports) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams();

      if (appliedFilters.from) {
        params.set("from", `${appliedFilters.from}T00:00:00`);
      }

      if (appliedFilters.to) {
        params.set("to", `${appliedFilters.to}T23:59:59`);
      }

      const query = params.toString();

      const response = await fetch(
        `/api/reports${query ? `?${query}` : ""}`,
        {
          method: "GET",
          credentials: "include",
        }
      );

      const result = await response.json();
      const data = result.data ?? result;

      if (!response.ok || result.success === false) {
        throw new Error(result.message || "Failed to generate report");
      }

      setReport(data.report);
    } catch (err) {
      setError(err.message || "Something went wrong");
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, [appliedFilters, canViewReports]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchReport();
  }, [fetchReport]);

  function handleFilterChange(event) {
    const { name, value } = event.target;

    setFilters((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function applyFilters(event) {
    event.preventDefault();

    if (
      filters.from &&
      filters.to &&
      filters.from > filters.to
    ) {
      setError("From date cannot be after To date.");
      return;
    }

    setError("");
    setAppliedFilters({ ...filters });
  }

  function clearFilters() {
    const empty = { from: "", to: "" };

    setFilters(empty);
    setAppliedFilters(empty);
    setError("");
  }

  async function exportCSV() {
    try {
      setExporting(true);
      setError("");

      const params = new URLSearchParams();
      params.set("format", "csv");

      if (appliedFilters.from) {
        params.set("from", `${appliedFilters.from}T00:00:00`);
      }

      if (appliedFilters.to) {
        params.set("to", `${appliedFilters.to}T23:59:59`);
      }

      const response = await fetch(
        `/api/reports?${params.toString()}`,
        {
          method: "GET",
          credentials: "include",
        }
      );

      if (!response.ok) {
        let message = "CSV export failed";

        try {
          const result = await response.json();
          message = result.message || message;
        } catch {
          // Keep the default message if the response isn't JSON.
        }

        throw new Error(message);
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = "aerowatch-report.csv";

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message || "CSV export failed");
    } finally {
      setExporting(false);
    }
  }

  const summaryCards = report
    ? [
        {
          title: "Total Flights",
          value: report.flights.reduce(
            (sum, item) => sum + Number(item.count),
            0
          ),
          color: "text-violet-300",
        },
        {
          title: "Total Incidents",
          value: report.incidents.reduce(
            (sum, item) => sum + Number(item.count),
            0
          ),
          color: "text-red-300",
        },
        {
          title: "Total Equipment",
          value: report.equipment.reduce(
            (sum, item) => sum + Number(item.count),
            0
          ),
          color: "text-lime-300",
        },
        {
          title: "Total Gates",
          value: report.gates.reduce(
            (sum, item) => sum + Number(item.count),
            0
          ),
          color: "text-sky-300",
        },
        {
          title: "Total Alerts",
          value: report.alerts.reduce(
            (sum, item) => sum + Number(item.count),
            0
          ),
          color: "text-orange-300",
        },
      ]
    : [];

  return (
    <main className="min-h-screen bg-[#090B14] text-[#F0EFFA]">
      <div className="flex min-h-screen">
        <AppSidebar permissions={permissions} activeHref="/reports" />

        {/* Main Content */}
        <section className="min-w-0 flex-1 p-5 md:p-8">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="mb-2 text-sm text-gray-500">
                Dashboard / Reports
              </p>
              <h2 className="text-3xl font-bold">Reports & Analytics</h2>
              <p className="mt-2 text-sm text-gray-400">
                View operational statistics and export system reports.
              </p>
            </div>

            {canExportReports && (
              <button
                onClick={exportCSV}
                disabled={exporting || loading || !report}
                className="rounded-xl bg-[#8B7CFF] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#7868ed] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {exporting ? "Exporting..." : "↓ Export CSV"}
              </button>
            )}
          </div>

          {/* Date Filter */}
          <form
            onSubmit={applyFilters}
            className="mb-8 rounded-2xl border border-white/10 bg-[#111421] p-5"
          >
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-lg font-semibold">Report Period</h3>

              <button
                type="button"
                onClick={clearFilters}
                className="text-sm text-[#A99EFF] hover:text-white"
              >
                Clear dates
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
              className="mt-5 rounded-xl border border-[#8B7CFF]/40 bg-[#8B7CFF]/15 px-6 py-3 text-sm font-semibold text-[#A99EFF] transition hover:bg-[#8B7CFF]/25"
            >
              Generate Report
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
            !canViewReports &&
            !permissionError && (
              <div className="mb-6 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
                Your role does not have permission to view reports.
              </div>
            )}

          {loading ? (
            <div className="rounded-2xl border border-white/10 bg-[#111421] p-12 text-center text-gray-400">
              Generating reports...
            </div>
          ) : report ? (
            <>
              {/* Report Summary */}
              <div className="mb-8">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xl font-semibold">
                    Operational Overview
                  </h3>
                  <p className="text-xs text-gray-500">
                    Generated: {formatDate(report.generated_at)}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {summaryCards.map((card) => (
                    <StatCard
                      key={card.title}
                      title={card.title}
                      value={card.value}
                      color={card.color}
                    />
                  ))}
                </div>
              </div>

              {/* Report Sections */}
              <div>
                <h3 className="mb-5 text-xl font-semibold">
                  Detailed Reports
                </h3>

                <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                  {REPORT_SECTIONS.map((section) => (
                    <ReportTable
                      key={section.key}
                      title={section.title}
                      rows={report[section.key] || []}
                      color={section.color}
                    />
                  ))}
                </div>
              </div>

              <div className="mt-8 rounded-2xl border border-white/10 bg-[#111421] p-5">
                <h3 className="font-semibold">Report Information</h3>
                <p className="mt-2 text-sm text-gray-400">
                  Date range: {report.filters?.from
                    ? formatDate(report.filters.from)
                    : "All available dates"}{" "}
                  —{" "}
                  {report.filters?.to
                    ? formatDate(report.filters.to)
                    : "Current"}
                </p>
                <p className="mt-2 text-xs text-gray-500">
                  Gate status statistics are not date-filtered by the current backend report query.
                </p>
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-[#111421] p-12 text-center">
              <p className="text-gray-300">No report data available.</p>
              <button
                onClick={fetchReport}
                className="mt-4 rounded-xl bg-[#8B7CFF] px-5 py-2 text-sm font-semibold text-white"
              >
                Try Again
              </button>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
