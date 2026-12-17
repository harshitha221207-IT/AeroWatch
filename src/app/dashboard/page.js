
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AppSidebar from "../AppSidebar";
import usePermissions from "@/lib/usePermissions";

function MetricCard({ label, value, detail, icon, accent }) {
  return (
    <div className="rounded-2xl border border-[#282A3B] bg-[#111522] p-5 transition hover:border-[#55536F]">
      <div className="flex items-start justify-between">
        <p className="text-xs font-semibold tracking-[0.12em] text-[#858BA2]">
          {label}
        </p>
        <span
          className="flex h-10 w-10 items-center justify-center rounded-xl text-lg"
          style={{ background: `${accent}18`, color: accent }}
        >
          {icon}
        </span>
      </div>

      <p className="mt-5 text-3xl font-semibold tracking-tight text-[#F4F2FF]">
        {value ?? 0}
      </p>

      <p className="mt-2 text-xs text-[#858BA2]">{detail}</p>
    </div>
  );
}

function StatusRow({ label, value, color }) {
  return (
    <div className="flex items-center justify-between py-2">
      <div className="flex items-center gap-2">
        <span
          className="h-2 w-2 rounded-full"
          style={{ backgroundColor: color }}
        />
        <span className="text-sm text-[#A3A3B8]">{label}</span>
      </div>
      <span className="text-sm font-semibold text-[#F4F2FF]">
        {value ?? 0}
      </span>
    </div>
  );
}

function severityColor(severity) {
  switch (severity?.toLowerCase()) {
    case "critical":
      return "bg-red-500/10 text-red-400 border-red-500/20";
    case "high":
      return "bg-orange-500/10 text-orange-400 border-orange-500/20";
    case "medium":
      return "bg-yellow-500/10 text-yellow-300 border-yellow-500/20";
    case "low":
      return "bg-green-500/10 text-green-400 border-green-500/20";
    default:
      return "bg-[#34394C] text-[#A3A3B8] border-[#454A60]";
  }
}

function formatDate(date) {
  if (!date) return "—";

  return new Date(date).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function DashboardPage() {
  const router = useRouter();
  const {
    permissions,
    loading: permissionLoading,
    error: permissionError,
  } = usePermissions();

  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  const canViewDashboard = permissions.includes("dashboard:view");

  const loadDashboard = useCallback(async () => {
    if (!canViewDashboard) {
      setLoading(false);
      return;
    }

    setError("");

    try {
      const response = await fetch("/api/dashboard", {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load dashboard.");
      }

      const data = result.dashboard ?? result.data?.dashboard;

      if (!data) {
        throw new Error("Dashboard data was not found in the API response.");
      }

      setDashboard(data);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [canViewDashboard]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadDashboard();
  }, [loadDashboard]);

  // LOGOUT FUNCTION
  const handleLogout = async () => {
    if (loggingOut) return;

    try {
      setLoggingOut(true);
      setError("");

      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
        cache: "no-store",
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok || result.success === false) {
        throw new Error(result.message || "Logout failed. Please try again.");
      }

      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(err.message || "Unable to log out.");
      setLoggingOut(false);
    }
  };

  const flights = dashboard?.flights;
  const gates = dashboard?.gates;
  const equipment = dashboard?.equipment;
  const incidents = dashboard?.incidents;
  const alerts = dashboard?.alerts;

  if (!permissionLoading && !canViewDashboard) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#090B14] p-6 text-[#F4F2FF]">
        <div className="max-w-md rounded-2xl border border-red-500/20 bg-[#111522] p-8 text-center">
          <p className="text-lg font-semibold">Dashboard access denied</p>
          <p className="mt-3 text-sm text-[#A3A3B8]">
            {permissionError ||
              "Your role does not have permission to view the dashboard."}
          </p>
        </div>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#090B14] text-[#F4F2FF]">
        <div className="text-center">
          <div className="mx-auto mb-4 h-9 w-9 animate-spin rounded-full border-2 border-[#34394C] border-t-[#8B7CFF]" />
          <p className="text-sm text-[#A3A3B8]">
            Connecting to operations centre...
          </p>
        </div>
      </main>
    );
  }

  if (error && !dashboard) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#090B14] p-6 text-[#F4F2FF]">
        <div className="max-w-md rounded-2xl border border-red-500/20 bg-[#111522] p-8 text-center">
          <p className="text-lg font-semibold">Dashboard unavailable</p>
          <p className="mt-3 text-sm text-[#A3A3B8]">{error}</p>

          <button
            onClick={() => {
              setLoading(true);
              loadDashboard();
            }}
            className="mt-6 rounded-xl bg-[#8B7CFF] px-5 py-3 text-sm font-semibold text-white"
          >
            Try again
          </button>

          <button
            onClick={handleLogout}
            disabled={loggingOut}
            className="mt-3 block w-full rounded-xl border border-red-500/30 px-5 py-3 text-sm font-semibold text-red-400 disabled:opacity-50"
          >
            {loggingOut ? "Logging out..." : "Logout"}
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#090B14] text-[#F4F2FF]">
      <div className="flex min-h-screen">

        <AppSidebar permissions={permissions} activeHref="/dashboard" />

        {/* MAIN CONTENT */}
        <section className="min-w-0 flex-1">

          {/* TOP BAR */}
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#282A3B] px-6 py-5 sm:px-9">
            <div>
              <p className="text-[10px] font-bold tracking-[0.2em] text-[#A99EFF]">
                CONTROL TOWER / OVERVIEW
              </p>
              <h1 className="mt-2 text-xl font-semibold sm:text-2xl">
                Operations Dashboard
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-3">

              {/* LOGOUT BUTTON */}
              <button
                onClick={handleLogout}
                disabled={loggingOut}
                className="rounded-xl border border-red-500/30 px-4 py-2.5 text-xs font-semibold text-red-400 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loggingOut ? "Logging out..." : "↪ Logout"}
              </button>

              <button
                onClick={loadDashboard}
                className="rounded-xl border border-[#34394C] px-4 py-2.5 text-xs font-semibold text-[#B9B6D0] transition hover:border-[#8B7CFF] hover:text-white"
              >
                ↻ Refresh
              </button>

              <div className="flex items-center gap-2 rounded-xl border border-[#34394C] bg-[#111522] px-3 py-2.5">
                <span className="h-2 w-2 rounded-full bg-[#C7F36B]" />
                <span className="text-xs text-[#A3A3B8]">Connected</span>
              </div>
            </div>
          </header>

          <div className="space-y-8 p-6 sm:p-9">

            {error && (
              <div className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                {error}
              </div>
            )}

            {/* WELCOME BANNER */}
            <section className="relative overflow-hidden rounded-2xl border border-[#51458D]/40 bg-gradient-to-r from-[#211D3B] via-[#17182B] to-[#111522] p-6 sm:p-8">
              <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full border border-[#A99EFF]/10" />
              <div className="pointer-events-none absolute -right-4 -top-12 h-48 w-48 rounded-full border border-[#A99EFF]/10" />

              <div className="relative z-10 max-w-xl">
                <p className="text-[10px] font-bold tracking-[0.2em] text-[#A99EFF]">
                  AIRPORT OPERATIONS INTELLIGENCE
                </p>
                <h2 className="mt-4 text-2xl font-semibold sm:text-3xl">
                  Welcome to the control tower.
                </h2>
                <p className="mt-3 text-sm leading-7 text-[#B1AEC7]">
                  Monitor airport activity, coordinate resources and
                  stay informed about incidents from one unified workspace.
                </p>
              </div>
              <div className="relative z-10 mt-6 flex flex-wrap gap-3">
                <div className="rounded-lg border border-[#A99EFF]/20 bg-[#8B7CFF]/10 px-3 py-2 text-xs text-[#C1B8FF]">
                  ✈ Flight monitoring
                </div>
                <div className="rounded-lg border border-[#C7F36B]/20 bg-[#C7F36B]/5 px-3 py-2 text-xs text-[#C7F36B]">
                  ◈ Resource coordination
                </div>
              </div>
            </section>

            {/* OVERVIEW METRICS */}
            <section>
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold tracking-[0.18em] text-[#777D93]">
                    LIVE OVERVIEW
                  </p>
                  <h2 className="mt-2 text-lg font-semibold">
                    Airport at a glance
                  </h2>
                </div>
                <span className="text-[10px] text-[#777D93]">
                  Data from database
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {flights && (
                  <MetricCard
                    label="TOTAL FLIGHTS"
                    value={flights.total}
                    detail={`${flights.boarding ?? 0} boarding · ${flights.delayed ?? 0} delayed`}
                    icon="✈"
                    accent="#A99EFF"
                  />
                )}
                {gates && (
                  <MetricCard
                    label="TOTAL GATES"
                    value={gates.total}
                    detail={`${gates.available ?? 0} available · ${gates.occupied ?? 0} occupied`}
                    icon="▦"
                    accent="#C7F36B"
                  />
                )}
                {equipment && (
                  <MetricCard
                    label="EQUIPMENT"
                    value={equipment.total}
                    detail={`${equipment.operational ?? 0} operational`}
                    icon="⚙"
                    accent="#62C9E8"
                  />
                )}
                {incidents && (
                  <MetricCard
                    label="TOTAL INCIDENTS"
                    value={incidents.total}
                    detail={`${incidents.open ?? 0} open · ${incidents.in_progress ?? 0} in progress`}
                    icon="⚠"
                    accent="#F0A76A"
                  />
                )}
                {alerts && (
                  <MetricCard
                    label="UNREAD ALERTS"
                    value={alerts.unread}
                    detail={`${alerts.total ?? 0} total alerts`}
                    icon="◉"
                    accent="#FF7D9A"
                  />
                )}
                {dashboard?.terminals && (
                  <MetricCard
                    label="TERMINALS"
                    value={dashboard.terminals.total}
                    detail="Registered airport terminals"
                    icon="⌂"
                    accent="#A99EFF"
                  />
                )}
              </div>
            </section>

            {/* STATUS PANELS */}
            {(flights || gates || equipment) && (
            <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">

              {flights && (
              <div className="rounded-2xl border border-[#282A3B] bg-[#111522] p-5">
                <div className="mb-4">
                  <p className="text-[10px] font-bold tracking-[0.17em] text-[#777D93]">
                    FLIGHT ACTIVITY
                  </p>
                  <h3 className="mt-2 text-base font-semibold">
                    Flight status breakdown
                  </h3>
                </div>

                <StatusRow label="Scheduled" value={flights?.scheduled} color="#A99EFF" />
                <StatusRow label="Boarding" value={flights?.boarding} color="#C7F36B" />
                <StatusRow label="Delayed" value={flights?.delayed} color="#F0A76A" />
                <StatusRow label="Departed" value={flights?.departed} color="#62C9E8" />
                <StatusRow label="Arrived" value={flights?.arrived} color="#65D6A4" />
                <StatusRow label="Cancelled" value={flights?.cancelled} color="#FF7D9A" />
              </div>
              )}

              {(gates || equipment) && (
              <div className="rounded-2xl border border-[#282A3B] bg-[#111522] p-5">
                <div className="mb-4">
                  <p className="text-[10px] font-bold tracking-[0.17em] text-[#777D93]">
                    RESOURCE STATUS
                  </p>
                  <h3 className="mt-2 text-base font-semibold">
                    Gates and equipment
                  </h3>
                </div>

                {gates && (
                  <>
                    <p className="mb-2 text-xs font-semibold text-[#A99EFF]">
                      GATES
                    </p>
                    <StatusRow label="Available" value={gates.available} color="#C7F36B" />
                    <StatusRow label="Occupied" value={gates.occupied} color="#62C9E8" />
                    <StatusRow label="Maintenance" value={gates.maintenance} color="#F0A76A" />
                  </>
                )}

                {gates && equipment && (
                  <div className="my-4 border-t border-[#282A3B]" />
                )}

                {equipment && (
                  <>
                    <p className="mb-2 text-xs font-semibold text-[#A99EFF]">
                      EQUIPMENT
                    </p>
                    <StatusRow label="Operational" value={equipment.operational} color="#C7F36B" />
                    <StatusRow label="Under maintenance" value={equipment.under_maintenance} color="#F0A76A" />
                    <StatusRow label="Faulty" value={equipment.faulty} color="#FF7D9A" />
                    <StatusRow label="Inactive" value={equipment.inactive} color="#777D93" />
                  </>
                )}
              </div>
              )}
            </section>
            )}

            {/* INCIDENT SUMMARY */}
            {(incidents || alerts) && (
            <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {incidents && (
              <div className="rounded-2xl border border-[#282A3B] bg-[#111522] p-5">
                <p className="text-[10px] font-bold tracking-[0.17em] text-[#777D93]">
                  INCIDENT MANAGEMENT
                </p>
                <h3 className="mt-2 text-base font-semibold">
                  Incident overview
                </h3>

                <div className="mt-5 grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[#1A1D2B] p-4">
                    <p className="text-xs text-[#858BA2]">Open</p>
                    <p className="mt-2 text-2xl font-semibold">{incidents?.open ?? 0}</p>
                  </div>
                  <div className="rounded-xl bg-[#1A1D2B] p-4">
                    <p className="text-xs text-[#858BA2]">In progress</p>
                    <p className="mt-2 text-2xl font-semibold">{incidents?.in_progress ?? 0}</p>
                  </div>
                  <div className="rounded-xl bg-[#1A1D2B] p-4">
                    <p className="text-xs text-[#858BA2]">Critical</p>
                    <p className="mt-2 text-2xl font-semibold text-red-400">{incidents?.critical ?? 0}</p>
                  </div>
                  <div className="rounded-xl bg-[#1A1D2B] p-4">
                    <p className="text-xs text-[#858BA2]">High severity</p>
                    <p className="mt-2 text-2xl font-semibold text-orange-400">{incidents?.high ?? 0}</p>
                  </div>
                </div>
              </div>
              )}

              {alerts && (
              <div className="rounded-2xl border border-[#282A3B] bg-[#111522] p-5">
                <p className="text-[10px] font-bold tracking-[0.17em] text-[#777D93]">
                  ALERT CENTRE
                </p>
                <h3 className="mt-2 text-base font-semibold">
                  Alert acknowledgement
                </h3>

                <div className="mt-6 flex items-center gap-5">
                  <div className="flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-full border-4 border-[#8B7CFF]/50 bg-[#8B7CFF]/10">
                    <span className="text-2xl font-bold text-[#F4F2FF]">
                      {alerts?.total
                        ? Math.round((alerts.acknowledged / alerts.total) * 100)
                        : 0}%
                    </span>
                    <span className="text-[9px] text-[#858BA2]">READ</span>
                  </div>

                  <div className="flex-1">
                    <StatusRow label="Unread" value={alerts?.unread} color="#FF7D9A" />
                    <StatusRow label="Acknowledged" value={alerts?.acknowledged} color="#C7F36B" />
                    <StatusRow label="Total alerts" value={alerts?.total} color="#A99EFF" />
                  </div>
                </div>
              </div>
              )}
            </section>
            )}

            {/* RECENT ACTIVITY */}
            {(dashboard?.recent_incidents ||
              dashboard?.recent_alerts) && (
            <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">

              {/* RECENT INCIDENTS */}
              {dashboard?.recent_incidents && (
              <div className="min-w-0 rounded-2xl border border-[#282A3B] bg-[#111522]">
                <div className="flex items-center justify-between border-b border-[#282A3B] p-5">
                  <div>
                    <p className="text-[10px] font-bold tracking-[0.17em] text-[#777D93]">
                      LATEST ACTIVITY
                    </p>
                    <h3 className="mt-2 font-semibold">Recent incidents</h3>
                  </div>
                  <Link href="/incidents" className="text-xs font-semibold text-[#A99EFF] hover:text-white">
                    View all →
                  </Link>
                </div>

                <div className="divide-y divide-[#282A3B]">
                  {dashboard?.recent_incidents?.length ? (
                    dashboard.recent_incidents.map((incident) => (
                      <div key={incident.id} className="p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-[#E6E4F2]">
                            {incident.title}
                          </p>
                          <span className={`rounded-md border px-2 py-1 text-[9px] font-semibold ${severityColor(incident.severity)}`}>
                            {incident.severity}
                          </span>
                        </div>
                        <div className="mt-2 flex flex-wrap justify-between gap-2 text-[10px] text-[#858BA2]">
                          <span>{incident.category} · {incident.status}</span>
                          <span>{formatDate(incident.created_at)}</span>
                        </div>
                        <p className="mt-2 text-[10px] text-[#626A80]">
                          Reported by {incident.reporter_name || "Unknown"}
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="p-5 text-sm text-[#858BA2]">
                      No incidents recorded.
                    </p>
                  )}
                </div>
              </div>
              )}

              {/* RECENT ALERTS */}
              {dashboard?.recent_alerts && (
              <div className="min-w-0 rounded-2xl border border-[#282A3B] bg-[#111522]">
                <div className="flex items-center justify-between border-b border-[#282A3B] p-5">
                  <div>
                    <p className="text-[10px] font-bold tracking-[0.17em] text-[#777D93]">
                      NOTIFICATIONS
                    </p>
                    <h3 className="mt-2 font-semibold">Recent alerts</h3>
                  </div>
                  <Link href="/alerts" className="text-xs font-semibold text-[#A99EFF] hover:text-white">
                    View all →
                  </Link>
                </div>

                <div className="divide-y divide-[#282A3B]">
                  {dashboard?.recent_alerts?.length ? (
                    dashboard.recent_alerts.map((alert) => (
                      <div key={alert.id} className="p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-[#E6E4F2]">
                            {alert.title}
                          </p>
                          <span className={`rounded-md border px-2 py-1 text-[9px] font-semibold ${severityColor(alert.severity)}`}>
                            {alert.severity}
                          </span>
                        </div>
                        <div className="mt-2 flex flex-wrap justify-between gap-2 text-[10px] text-[#858BA2]">
                          <span>{alert.alert_type}</span>
                          <span>{formatDate(alert.created_at)}</span>
                        </div>
                        <p className={`mt-2 text-[10px] font-semibold ${alert.is_read ? "text-[#C7F36B]" : "text-[#FF7D9A]"}`}>
                          {alert.is_read ? "Acknowledged" : "Unread"}
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="p-5 text-sm text-[#858BA2]">
                      No alerts recorded.
                    </p>
                  )}
                </div>
              </div>
              )}
            </section>
            )}

            {/* FOOTER */}
            <footer className="border-t border-[#282A3B] py-5 text-center text-[10px] tracking-[0.12em] text-[#626A80]">
              AEROWATCH · AIRPORT OPERATIONS MONITORING SYSTEM
            </footer>

          </div>
        </section>
      </div>
    </main>
  );
}
