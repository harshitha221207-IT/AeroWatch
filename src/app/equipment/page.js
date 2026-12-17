
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import EquipmentForm from "./EquipmentForm";
import EquipmentDetails from "./EquipmentDetails";
import AppSidebar from "../AppSidebar";
import usePermissions from "@/lib/usePermissions";

export default function EquipmentPage() {
  const { permissions, roleName } = usePermissions();
  const [equipment, setEquipment] = useState([]);
  const [terminals, setTerminals] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [terminalFilter, setTerminalFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingEquipment, setEditingEquipment] = useState(null);
  const [selectedEquipment, setSelectedEquipment] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const fetchEquipment = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();

      if (search.trim()) params.set("search", search.trim());
      if (statusFilter) params.set("status", statusFilter);
      if (terminalFilter) params.set("terminal_id", terminalFilter);
      if (typeFilter) params.set("equipment_type", typeFilter);

      const response = await fetch(
        `/api/equipment?${params.toString()}`,
        {
          credentials: "include",
          cache: "no-store",
        }
      );

      const result = await response.json();

      if (!response.ok || result.success === false) {
        throw new Error(result.message || "Failed to load equipment.");
      }

      const data = result.data ?? result;
      setEquipment(data.equipment || []);
    } catch (err) {
      setError(err.message || "Unable to load equipment.");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, terminalFilter, typeFilter]);

  const fetchTerminals = useCallback(async () => {
    try {
      const response = await fetch("/api/terminals", {
        credentials: "include",
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || result.success === false) {
        throw new Error(result.message || "Failed to load terminals.");
      }

      const data = result.data ?? result;
      setTerminals(data.terminals || []);
    } catch (err) {
      console.error("Terminal loading error:", err);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchTerminals();
  }, [fetchTerminals]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchEquipment();
    }, 300);

    return () => clearTimeout(timer);
  }, [fetchEquipment]);

  const statuses = useMemo(
    () => [
      ...new Set(equipment.map((item) => item.status).filter(Boolean)),
    ],
    [equipment]
  );

  const equipmentTypes = useMemo(
    () => [
      ...new Set(
        equipment.map((item) => item.equipment_type).filter(Boolean)
      ),
    ],
    [equipment]
  );

  const operationalCount = equipment.filter(
    (item) => item.status === "Operational"
  ).length;

  const maintenanceCount = equipment.filter(
    (item) =>
      item.status === "Maintenance" ||
      item.status === "Under Maintenance"
  ).length;

  const canCreateEquipment = permissions.includes("equipment:create");
  const canUpdateEquipment = permissions.includes("equipment:update");

  function openAddForm() {
    setEditingEquipment(null);
    setShowForm(true);
  }

  function openEditForm(item) {
    setEditingEquipment(item);
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditingEquipment(null);
  }

  function handleSaved() {
    setNotice("Equipment saved successfully.");
    fetchEquipment();

    setTimeout(() => {
      setNotice("");
    }, 3000);
  }

  function formatDate(value) {
    if (!value) return "—";

    return new Date(value).toLocaleDateString("en-IN");
  }

  function statusStyle(status) {
    switch (status) {
      case "Operational":
        return "bg-lime-400/10 text-lime-300 border-lime-400/20";

      case "Maintenance":
      case "Under Maintenance":
        return "bg-yellow-400/10 text-yellow-300 border-yellow-400/20";

      case "Faulty":
        return "bg-red-400/10 text-red-300 border-red-400/20";

      default:
        return "bg-white/10 text-gray-300 border-white/10";
    }
  }

  return (
    <main className="min-h-screen bg-[#090B14] text-[#F0EFFA]">
      <div className="flex min-h-screen">

        <AppSidebar permissions={permissions} activeHref="/equipment" />

        {/* Main Content */}
        <section className="min-w-0 flex-1">

          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-5 py-5 md:px-9">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#A99EFF]">
                Airport Operations / Management
              </p>

              <h1 className="mt-2 text-2xl font-bold tracking-tight">
                Equipment Management
              </h1>

              <p className="mt-1 text-sm text-gray-500">
                Monitor and manage airport operational equipment.
              </p>
            </div>

            {canCreateEquipment && (
              <button
                onClick={openAddForm}
                className="rounded-xl bg-[#8B7CFF] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#7665f5]"
              >
                + Add Equipment
              </button>
            )}
          </header>

          <div className="space-y-7 p-5 md:p-9">

            {notice && (
              <div className="rounded-xl border border-lime-400/20 bg-lime-400/10 p-3 text-sm text-lime-300">
                {notice}
              </div>
            )}

            {error && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
                <span>{error}</span>
                <button onClick={fetchEquipment} className="font-semibold underline">
                  Retry
                </button>
              </div>
            )}

            {/* Statistics */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                {
                  label: "Total Equipment",
                  value: equipment.length,
                  color: "text-white",
                  icon: "⌘",
                },
                {
                  label: "Operational",
                  value: operationalCount,
                  color: "text-lime-300",
                  icon: "✓",
                },
                {
                  label: "Under Maintenance",
                  value: maintenanceCount,
                  color: "text-yellow-300",
                  icon: "⚙",
                },
                {
                  label: "Equipment Types",
                  value: equipmentTypes.length,
                  color: "text-[#A99EFF]",
                  icon: "▦",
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

            {/* Equipment Inventory */}
            <section className="rounded-2xl border border-white/10 bg-[#111421] p-5">
              <div className="mb-5">
                <h2 className="text-base font-semibold">Equipment Inventory</h2>
                <p className="mt-1 text-xs text-gray-500">
                  Search, filter, view and update equipment.
                </p>
              </div>

              {/* Search and Filters */}
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <input
                  type="search"
                  placeholder="Search equipment..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="rounded-xl border border-white/10 bg-[#0B0E18] px-4 py-3 text-sm text-white outline-none placeholder:text-gray-600 focus:border-[#8B7CFF]/60"
                />

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-xl border border-white/10 bg-[#0B0E18] px-4 py-3 text-sm text-gray-300 outline-none focus:border-[#8B7CFF]/60"
                >
                  <option value="">All Statuses</option>
                  {statuses.map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>

                <select
                  value={terminalFilter}
                  onChange={(e) => setTerminalFilter(e.target.value)}
                  className="rounded-xl border border-white/10 bg-[#0B0E18] px-4 py-3 text-sm text-gray-300 outline-none focus:border-[#8B7CFF]/60"
                >
                  <option value="">All Terminals</option>
                  {terminals.map((terminal) => (
                    <option key={terminal.id} value={terminal.id}>
                      {terminal.terminal_name}
                    </option>
                  ))}
                </select>

                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="rounded-xl border border-white/10 bg-[#0B0E18] px-4 py-3 text-sm text-gray-300 outline-none focus:border-[#8B7CFF]/60"
                >
                  <option value="">All Equipment Types</option>
                  {equipmentTypes.map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              {(search || statusFilter || terminalFilter || typeFilter) && (
                <button
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("");
                    setTerminalFilter("");
                    setTypeFilter("");
                  }}
                  className="mt-3 text-xs text-[#A99EFF] hover:text-white"
                >
                  Clear filters
                </button>
              )}

              {/* Equipment Table */}
              <div className="mt-6 overflow-x-auto">
                <table className="w-full min-w-[850px] text-left">
                  <thead>
                    <tr className="border-b border-white/10 text-[10px] uppercase tracking-[0.15em] text-gray-500">
                      <th className="px-3 py-4 font-semibold">Equipment</th>
                      <th className="px-3 py-4 font-semibold">Code</th>
                      <th className="px-3 py-4 font-semibold">Type</th>
                      <th className="px-3 py-4 font-semibold">Terminal</th>
                      <th className="px-3 py-4 font-semibold">Status</th>
                      <th className="px-3 py-4 font-semibold">Last Maintenance</th>
                      <th className="px-3 py-4 font-semibold">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-white/5">
                    {loading ? (
                      <tr>
                        <td colSpan="7" className="px-3 py-12 text-center text-sm text-gray-500">
                          Loading equipment...
                        </td>
                      </tr>
                    ) : equipment.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="px-3 py-12 text-center text-sm text-gray-400">
                          No equipment found. Try changing your filters.
                        </td>
                      </tr>
                    ) : (
                      equipment.map((item) => (
                        <tr key={item.id} className="transition hover:bg-white/[0.025]">
                          <td className="px-3 py-4 text-sm font-medium text-white">
                            {item.equipment_name}
                          </td>

                          <td className="px-3 py-4 font-mono text-sm text-[#C4BBFF]">
                            {item.equipment_code}
                          </td>

                          <td className="px-3 py-4 text-sm text-gray-300">
                            {item.equipment_type}
                          </td>

                          <td className="px-3 py-4 text-sm text-gray-300">
                            {item.terminal_name || "—"}
                          </td>

                          <td className="px-3 py-4">
                            <span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-semibold ${statusStyle(item.status)}`}>
                              {item.status}
                            </span>
                          </td>

                          <td className="px-3 py-4 text-xs text-gray-400">
                            {formatDate(item.last_maintenance)}
                          </td>

                          <td className="px-3 py-4">
                            <div className="flex gap-3 text-sm">
                              <button
                                onClick={() => setSelectedEquipment(item.id)}
                                className="text-[#A99EFF] hover:text-white"
                              >
                                View
                              </button>

                              {canUpdateEquipment && (
                                <button
                                  onClick={() => openEditForm(item)}
                                  className="text-lime-300 hover:text-white"
                                >
                                  Edit
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 flex flex-wrap justify-between gap-2 border-t border-white/5 pt-4 text-xs text-gray-500">
                <span>
                  {loading ? "Loading..." : `Showing ${equipment.length} equipment record(s)`}
                </span>
                <span>Data synchronized with AeroWatch API</span>
              </div>
            </section>

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-gray-600">
              <span>AeroWatch · Airport Operations Monitoring System</span>
              <span>Midnight Control Tower Interface</span>
            </div>
          </div>
        </section>
      </div>

      {/* Add / Edit Modal */}
      {showForm && (
        <EquipmentForm
          equipment={editingEquipment}
          terminals={terminals}
          statuses={statuses}
          roleName={roleName}
          canCreate={canCreateEquipment}
          canUpdate={canUpdateEquipment}
          onClose={closeForm}
          onSaved={handleSaved}
        />
      )}

      {/* Details Modal */}
      {selectedEquipment !== null && (
        <EquipmentDetails
          equipmentId={selectedEquipment}
          onClose={() => setSelectedEquipment(null)}
        />
      )}
    </main>
  );
}
