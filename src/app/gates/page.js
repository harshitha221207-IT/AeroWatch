"use client";

import { useCallback, useEffect, useState } from "react";
import GateForm from "./GateForm";
import GateAssignmentForm from "./GateAssignmentForm";
import AppSidebar from "../AppSidebar";
import usePermissions from "@/lib/usePermissions";

const GATE_STATUSES = ["Available", "Occupied", "Maintenance"];

const navigation = [
  { label: "Overview", href: "/dashboard", icon: "◫" },
  { label: "Flights", href: "/flights", icon: "✈" },
  { label: "Gates", href: "/gates", icon: "▦" },
  { label: "Equipment", href: "/equipment", icon: "⚙" },
  { label: "Incidents", href: "/incidents", icon: "⚠" },
  { label: "Alerts", href: "/alerts", icon: "◉" },
  { label: "Users", href: "/users", icon: "♙" },
  { label: "Audit Logs", href: "/audit-logs", icon: "▤" },
  { label: "Reports", href: "/reports", icon: "▥" },
];

async function fetchJson(url) {
  const response = await fetch(url, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
  });
  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Unable to load AeroWatch data.");
  }

  return result;
}

function getGateStatusStyle(status) {
  const styles = {
    Available: "bg-lime-400/10 text-lime-300 border-lime-400/20",
    Occupied: "bg-cyan-400/10 text-cyan-300 border-cyan-400/20",
    Maintenance: "bg-orange-400/10 text-orange-300 border-orange-400/20",
  };

  return styles[status] || "bg-white/5 text-gray-300 border-white/10";
}

export default function GatesPage() {
  const {
    permissions: currentPermissions,
    roleName: currentRoleName,
  } = usePermissions();
  const [gates, setGates] = useState([]);
  const [assignmentGates, setAssignmentGates] = useState([]);
  const [terminals, setTerminals] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [flights, setFlights] = useState([]);
  const [search, setSearch] = useState("");
  const [terminalId, setTerminalId] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const canViewGates = currentPermissions.includes("gates:view");
  const canManageGates = currentPermissions.includes("gates:manage");
  const canUpdateGateStatus = currentPermissions.includes(
    "gates:update_status"
  );
  const canManageAssignments = currentPermissions.includes(
    "gate_assignments:manage"
  );

  const loadData = useCallback(async () => {
    if (!canViewGates) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const gateParams = new URLSearchParams();
      if (search.trim()) gateParams.set("search", search.trim());
      if (terminalId) gateParams.set("terminal_id", terminalId);
      if (status) gateParams.set("status", status);

      const requests = [
        fetchJson(`/api/gates?${gateParams.toString()}`),
        fetchJson("/api/terminals"),
        fetchJson("/api/gate-assignments?status=Active"),
      ];

      if (canManageAssignments) {
        requests.push(fetchJson("/api/gates"));
        requests.push(fetchJson("/api/flights"));
      }

      const [
        gateResult,
        terminalResult,
        assignmentResult,
        assignmentGateResult,
        flightResult,
      ] = await Promise.all(requests);

      setGates(gateResult.gates ?? []);
      setAssignmentGates(assignmentGateResult?.gates ?? []);
      setTerminals(terminalResult.terminals ?? []);
      setAssignments(assignmentResult.gate_assignments ?? []);
      setFlights(flightResult?.flights ?? []);
    } catch (err) {
      setError(err.message || "Unable to load gate operations.");
    } finally {
      setLoading(false);
    }
  }, [
    search,
    status,
    terminalId,
    canViewGates,
    canManageAssignments,
  ]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData();
  }, [loadData]);

  async function handleSaved(message) {
    await loadData();
    setSuccess(message);
  }

  const activeAssignmentByGate = new Map(
    assignments.map((assignment) => [assignment.gate_id, assignment])
  );

  const availableCount = gates.filter(
    (gate) => gate.status === "Available"
  ).length;
  const occupiedCount = gates.filter(
    (gate) => gate.status === "Occupied"
  ).length;
  const maintenanceCount = gates.filter(
    (gate) => gate.status === "Maintenance"
  ).length;

  return (
    <main className="min-h-screen bg-[#090B14] text-[#F0EFFA]">
      <div className="flex min-h-screen">
        <AppSidebar
          permissions={currentPermissions}
          activeHref="/gates"
        />

        <section className="min-w-0 flex-1">
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-5 py-5 md:px-9">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#A99EFF]">
                Airport Operations / Management
              </p>
              <h1 className="mt-2 text-2xl font-bold tracking-tight">
                Gate Management
              </h1>
              <p className="mt-1 text-sm text-gray-500">
                Monitor gate availability and manage flight assignments.
              </p>
            </div>

            <div className="flex items-center gap-3">
              {canManageGates && (
                <GateForm
                  terminals={terminals}
                  canManage={canManageGates}
                  canUpdateStatus={canUpdateGateStatus}
                  onSaved={handleSaved}
                />
              )}
              <button
                type="button"
                onClick={loadData}
                disabled={loading}
                className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-gray-200 transition hover:border-[#8B7CFF]/40 hover:bg-[#8B7CFF]/10 disabled:opacity-50"
              >
                {loading ? "Refreshing..." : "↻ Refresh"}
              </button>
            </div>
          </header>

          <div className="space-y-7 p-5 md:p-9">
            {!loading &&
            currentPermissions.length > 0 &&
            !canViewGates ? (
              <div className="rounded-2xl border border-red-400/20 bg-red-400/5 p-6 text-sm text-red-300">
                Your role does not have permission to view gate management.
              </div>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {[
                    {
                      label: "Total Gates",
                      value: gates.length,
                      color: "text-white",
                    },
                    {
                      label: "Available",
                      value: availableCount,
                      color: "text-[#C7F36B]",
                    },
                    {
                      label: "Occupied",
                      value: occupiedCount,
                      color: "text-cyan-300",
                    },
                    {
                      label: "Maintenance",
                      value: maintenanceCount,
                      color: "text-orange-300",
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-2xl border border-white/10 bg-[#111421] p-5"
                    >
                      <p className="text-sm text-gray-400">{item.label}</p>
                      <p
                        className={`mt-4 text-3xl font-bold ${item.color}`}
                      >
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
                    <h2 className="text-base font-semibold">Gate Directory</h2>
                    <p className="mt-1 text-xs text-gray-500">
                      Search gates and manage active flight assignments.
                    </p>
                  </div>

                  <div className="grid gap-3 md:grid-cols-3">
                    <input
                      type="search"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Search gate or terminal..."
                      className="rounded-xl border border-white/10 bg-[#0B0E18] px-4 py-3 text-sm text-white outline-none placeholder:text-gray-600 focus:border-[#8B7CFF]/60"
                    />

                    <select
                      value={terminalId}
                      onChange={(event) => setTerminalId(event.target.value)}
                      className="rounded-xl border border-white/10 bg-[#0B0E18] px-4 py-3 text-sm text-gray-300 outline-none focus:border-[#8B7CFF]/60"
                    >
                      <option value="">All terminals</option>
                      {terminals.map((terminal) => (
                        <option key={terminal.id} value={terminal.id}>
                          {terminal.terminal_code} - {terminal.terminal_name}
                        </option>
                      ))}
                    </select>

                    <select
                      value={status}
                      onChange={(event) => setStatus(event.target.value)}
                      className="rounded-xl border border-white/10 bg-[#0B0E18] px-4 py-3 text-sm text-gray-300 outline-none focus:border-[#8B7CFF]/60"
                    >
                      <option value="">All statuses</option>
                      {GATE_STATUSES.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </div>

                  {(search || terminalId || status) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearch("");
                        setTerminalId("");
                        setStatus("");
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
                        type="button"
                        onClick={loadData}
                        className="ml-3 underline"
                      >
                        Try again
                      </button>
                    </div>
                  )}

                  {success && (
                    <div className="mt-5 rounded-xl border border-[#C7F36B]/20 bg-[#C7F36B]/5 p-4 text-sm text-[#C7F36B]">
                      {success}
                    </div>
                  )}

                  <div className="mt-6 overflow-x-auto">
                    <table className="w-full min-w-[980px] text-left">
                      <thead>
                        <tr className="border-b border-white/10 text-[10px] uppercase tracking-[0.15em] text-gray-500">
                          <th className="px-3 py-4 font-semibold">Gate</th>
                          <th className="px-3 py-4 font-semibold">Terminal</th>
                          <th className="px-3 py-4 font-semibold">Status</th>
                          <th className="px-3 py-4 font-semibold">
                            Active Assignment
                          </th>
                          <th className="px-3 py-4 font-semibold">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {loading ? (
                          <tr>
                            <td
                              colSpan="5"
                              className="px-3 py-12 text-center text-sm text-gray-500"
                            >
                              Loading gate information...
                            </td>
                          </tr>
                        ) : gates.length === 0 ? (
                          <tr>
                            <td colSpan="5" className="px-3 py-12 text-center">
                              <p className="text-sm font-medium text-gray-300">
                                No gates found
                              </p>
                              <p className="mt-2 text-xs text-gray-600">
                                Try changing your search or filters.
                              </p>
                            </td>
                          </tr>
                        ) : (
                          gates.map((gate) => {
                            const assignment = activeAssignmentByGate.get(
                              gate.id
                            );

                            return (
                              <tr
                                key={gate.id}
                                className="transition hover:bg-white/[0.025]"
                              >
                                <td className="px-3 py-4">
                                  <p className="font-mono text-sm font-semibold text-[#C4BBFF]">
                                    {gate.gate_number}
                                  </p>
                                  <p className="mt-1 text-[10px] text-gray-600">
                                    ID: {gate.id}
                                  </p>
                                </td>
                                <td className="px-3 py-4">
                                  <p className="text-sm text-gray-200">
                                    {gate.terminal_code || "—"}
                                  </p>
                                  <p className="mt-1 text-xs text-gray-600">
                                    {gate.terminal_name || ""}
                                  </p>
                                </td>
                                <td className="px-3 py-4">
                                  <span
                                    className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-semibold ${getGateStatusStyle(
                                      gate.status
                                    )}`}
                                  >
                                    {gate.status}
                                  </span>
                                </td>
                                <td className="px-3 py-4">
                                  {assignment ? (
                                    <>
                                      <p className="text-sm font-semibold text-gray-200">
                                        {assignment.flight_number}
                                      </p>
                                      <p className="mt-1 text-xs text-gray-600">
                                        {assignment.origin} →{" "}
                                        {assignment.destination}
                                      </p>
                                    </>
                                  ) : (
                                    <span className="text-xs text-gray-600">
                                      No active assignment
                                    </span>
                                  )}
                                </td>
                                <td className="px-3 py-4">
                                  <div className="flex flex-wrap gap-2">
                                    {(canManageGates ||
                                      canUpdateGateStatus) && (
                                      <GateForm
                                        gate={gate}
                                        terminals={terminals}
                                        canManage={canManageGates}
                                        canUpdateStatus={
                                          canUpdateGateStatus
                                        }
                                        onSaved={handleSaved}
                                      />
                                    )}

                                    {canManageAssignments &&
                                      gate.status === "Available" &&
                                      !assignment && (
                                        <GateAssignmentForm
                                          mode="assign"
                                          gate={gate}
                                          flights={flights}
                                          gates={assignmentGates}
                                          onSaved={handleSaved}
                                        />
                                      )}

                                    {canManageAssignments && assignment && (
                                      <>
                                        <GateAssignmentForm
                                          mode="reassign"
                                          gate={gate}
                                          assignment={assignment}
                                          flights={flights}
                                          gates={assignmentGates}
                                          onSaved={handleSaved}
                                        />
                                        <GateAssignmentForm
                                          mode="release"
                                          gate={gate}
                                          assignment={assignment}
                                          flights={flights}
                                          gates={assignmentGates}
                                          onSaved={handleSaved}
                                        />
                                      </>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-4 flex flex-wrap justify-between gap-2 border-t border-white/5 pt-4 text-xs text-gray-500">
                    <span>
                      {loading
                        ? "Loading..."
                        : `Showing ${gates.length} gate(s)`}
                    </span>
                    <span>
                      {currentRoleName
                        ? `Signed in as ${currentRoleName}`
                        : "Live API data"}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-gray-600">
                  <span>AeroWatch · Airport Operations Monitoring System</span>
                  <span>Midnight Control Tower Interface</span>
                </div>
              </>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
