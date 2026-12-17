
"use client";

import { useCallback, useEffect, useState } from "react";
import AddFlightForm from "./AddFlightForm";
import EditFlightForm from "./EditFlightForm";
import AppSidebar from "../AppSidebar";
import usePermissions from "@/lib/usePermissions";
const STATUSES = [
  "Scheduled",
  "Boarding",
  "Delayed",
  "Departed",
  "Arrived",
  "Cancelled",
];

const TYPES = ["Arrival", "Departure"];

function getStatusStyle(status) {
  const styles = {
    Scheduled: "bg-blue-400/10 text-blue-300 border-blue-400/20",
    Boarding: "bg-violet-400/10 text-violet-300 border-violet-400/20",
    Delayed: "bg-amber-400/10 text-amber-300 border-amber-400/20",
    Departed: "bg-cyan-400/10 text-cyan-300 border-cyan-400/20",
    Arrived: "bg-lime-400/10 text-lime-300 border-lime-400/20",
    Cancelled: "bg-red-400/10 text-red-300 border-red-400/20",
  };

  return styles[status] || "bg-white/5 text-gray-300 border-white/10";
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

export default function FlightsPage() {
  const { permissions, roleName } = usePermissions();
  const [flights, setFlights] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [flightType, setFlightType] = useState("");

  const fetchFlights = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();

      if (search.trim()) params.set("search", search.trim());
      if (status) params.set("status", status);
      if (flightType) params.set("flight_type", flightType);

      const response = await fetch(
        `/api/flights?${params.toString()}`,
        {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load flights.");
      }

      const data = result.data ?? result;
      setFlights(data.flights ?? result.flights ?? []);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [search, status, flightType]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchFlights();
  }, [fetchFlights]);

  const scheduledCount = flights.filter(
    (flight) => flight.status === "Scheduled"
  ).length;

  const boardingCount = flights.filter(
    (flight) => flight.status === "Boarding"
  ).length;

  const delayedCount = flights.filter(
    (flight) => flight.status === "Delayed"
  ).length;

  const canCreateFlights = permissions.includes("flights:create");
  const canUpdateFlights = permissions.includes("flights:update");

  return (
    <main className="min-h-screen bg-[#090B14] text-[#F0EFFA]">
      <div className="flex min-h-screen">
        <AppSidebar permissions={permissions} activeHref="/flights" />

        <section className="min-w-0 flex-1">
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-5 py-5 md:px-9">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#A99EFF]">
                Airport Operations / Management
              </p>
              <h1 className="mt-2 text-2xl font-bold tracking-tight">
                Flights Management
              </h1>
              <p className="mt-1 text-sm text-gray-500">
                Monitor and manage scheduled airport flights.
              </p>
            </div>

            <div className="flex items-center gap-3">
  {canCreateFlights && <AddFlightForm onCreated={fetchFlights} />}

  <button
    onClick={fetchFlights}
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
                  label: "Total Flights",
                  value: flights.length,
                  color: "text-white",
                  icon: "✈",
                },
                {
                  label: "Scheduled",
                  value: scheduledCount,
                  color: "text-blue-300",
                  icon: "◷",
                },
                {
                  label: "Boarding",
                  value: boardingCount,
                  color: "text-[#A99EFF]",
                  icon: "↗",
                },
                {
                  label: "Delayed",
                  value: delayedCount,
                  color: "text-amber-300",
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
                <h2 className="text-base font-semibold">Flight Directory</h2>
                <p className="mt-1 text-xs text-gray-500">
                  Search and filter flights using live system data.
                </p>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search flight, airline or route..."
                  className="rounded-xl border border-white/10 bg-[#0B0E18] px-4 py-3 text-sm text-white outline-none placeholder:text-gray-600 focus:border-[#8B7CFF]/60"
                />

                <select
                  value={status}
                  onChange={(event) => setStatus(event.target.value)}
                  className="rounded-xl border border-white/10 bg-[#0B0E18] px-4 py-3 text-sm text-gray-300 outline-none focus:border-[#8B7CFF]/60"
                >
                  <option value="">All flight statuses</option>
                  {STATUSES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>

                <select
                  value={flightType}
                  onChange={(event) => setFlightType(event.target.value)}
                  className="rounded-xl border border-white/10 bg-[#0B0E18] px-4 py-3 text-sm text-gray-300 outline-none focus:border-[#8B7CFF]/60"
                >
                  <option value="">All flight types</option>
                  {TYPES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              {(search || status || flightType) && (
                <button
                  onClick={() => {
                    setSearch("");
                    setStatus("");
                    setFlightType("");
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
                    onClick={fetchFlights}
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
        <th className="px-3 py-4 font-semibold">Flight</th>
        <th className="px-3 py-4 font-semibold">Airline</th>
        <th className="px-3 py-4 font-semibold">Route</th>
        <th className="px-3 py-4 font-semibold">Type</th>
        <th className="px-3 py-4 font-semibold">Scheduled</th>
        <th className="px-3 py-4 font-semibold">Gate</th>
        <th className="px-3 py-4 font-semibold">Status</th>
        <th className="px-3 py-4 font-semibold">Actions</th>
      </tr>
    </thead>

    <tbody className="divide-y divide-white/5">
      {loading ? (
        <tr>
          <td colSpan="8" className="px-3 py-12 text-center text-sm text-gray-500">
            Loading flight information...
          </td>
        </tr>
      ) : flights.length === 0 ? (
        <tr>
          <td colSpan="8" className="px-3 py-12 text-center">
            <p className="text-sm font-medium text-gray-300">
              No flights found
            </p>
            <p className="mt-2 text-xs text-gray-600">
              Try changing your search or filters.
            </p>
          </td>
        </tr>
      ) : (
        flights.map((flight) => (
          <tr
            key={flight.id}
            className="transition hover:bg-white/[0.025]"
          >
            <td className="px-3 py-4">
              <p className="font-mono text-sm font-semibold text-[#C4BBFF]">
                {flight.flight_number}
              </p>
              <p className="mt-1 text-[10px] text-gray-600">
                ID: {flight.id}
              </p>
            </td>

            <td className="px-3 py-4">
              <p className="text-sm text-gray-200">
                {flight.airline_name || "—"}
              </p>
              <p className="mt-1 text-xs text-gray-600">
                {flight.airline_code || ""}
              </p>
            </td>

            <td className="px-3 py-4">
              <p className="text-sm text-gray-200">
                {flight.origin} → {flight.destination}
              </p>
            </td>

            <td className="px-3 py-4 text-sm text-gray-400">
              {flight.flight_type}
            </td>

            <td className="px-3 py-4 text-xs text-gray-400">
              {formatDate(flight.scheduled_time)}
            </td>

            <td className="px-3 py-4">
              <p className="text-sm text-gray-300">
                {flight.gate_number || "Unassigned"}
              </p>
              <p className="mt-1 text-[10px] text-gray-600">
                {flight.terminal_code || ""}
              </p>
            </td>

            <td className="px-3 py-4">
              <span
                className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-semibold ${getStatusStyle(
                  flight.status
                )}`}
              >
                {flight.status}
              </span>
            </td>

            <td className="px-3 py-4">
              {canUpdateFlights && (
                <EditFlightForm
                  flight={flight}
                  roleName={roleName}
                  onUpdated={fetchFlights}
                />
              )}
            </td>
          </tr>
        ))
      )}
    </tbody>
  </table>
</div>

<div className="mt-4 flex flex-wrap justify-between gap-2 border-t border-white/5 pt-4 text-xs text-gray-500">
  <span>
    {loading
      ? "Loading..."
      : `Showing ${flights.length} flight(s)`}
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
</main>
);
}
