"use client";

import Link from "next/link";
import { PERMISSIONS } from "@/lib/rbac";

const NAV_ITEMS = [
  {
    label: "Overview",
    href: "/dashboard",
    icon: "◫",
    permission: PERMISSIONS.DASHBOARD_VIEW,
  },
  {
    label: "Flights",
    href: "/flights",
    icon: "✈",
    permission: PERMISSIONS.FLIGHTS_VIEW,
  },
  {
    label: "Gates",
    href: "/gates",
    icon: "▦",
    permission: PERMISSIONS.GATES_VIEW,
  },
  {
    label: "Equipment",
    href: "/equipment",
    icon: "⌘",
    permission: PERMISSIONS.EQUIPMENT_VIEW,
  },
  {
    label: "Incidents",
    href: "/incidents",
    icon: "⚑",
    permission: PERMISSIONS.INCIDENTS_VIEW,
  },
  {
    label: "Alerts",
    href: "/alerts",
    icon: "◉",
    permission: PERMISSIONS.ALERTS_VIEW,
  },
  {
    label: "Users",
    href: "/users",
    icon: "♙",
    permission: PERMISSIONS.USERS_VIEW,
  },
  {
    label: "Audit Logs",
    href: "/audit-logs",
    icon: "≡",
    permission: PERMISSIONS.AUDIT_LOGS_VIEW,
  },
  {
    label: "Reports",
    href: "/reports",
    icon: "▤",
    permission: PERMISSIONS.REPORTS_VIEW,
  },
];

export default function AppSidebar({ permissions = [], activeHref }) {
  return (
    <aside className="hidden w-64 shrink-0 border-r border-white/10 bg-[#0D0F1B] p-6 lg:block">
      <Link href="/dashboard" className="mb-12 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#8B7CFF]/15 text-xl text-[#A99EFF]">
          ◈
        </div>
        <div>
          <p className="text-lg font-bold tracking-wide">AeroWatch</p>
          <p className="text-[10px] uppercase tracking-[0.2em] text-gray-500">
            Control Tower
          </p>
        </div>
      </Link>

      <p className="mb-4 text-[10px] font-semibold uppercase tracking-[0.2em] text-gray-600">
        Operations
      </p>

      <nav className="space-y-2">
        {NAV_ITEMS.filter((item) =>
          permissions.includes(item.permission)
        ).map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={
              activeHref === item.href
                ? "block rounded-xl border border-[#8B7CFF]/20 bg-[#8B7CFF]/10 px-4 py-3 text-sm font-semibold text-[#B5AAFF]"
                : "block rounded-xl px-4 py-3 text-sm text-gray-400 hover:bg-white/5 hover:text-white"
            }
          >
            {item.icon} {item.label}
          </Link>
        ))}
      </nav>

      <div className="mt-12 rounded-xl border border-[#8B7CFF]/15 bg-[#8B7CFF]/5 p-4">
        <p className="text-xs font-semibold text-[#A99EFF]">SYSTEM STATUS</p>
        <p className="mt-2 flex items-center gap-2 text-xs text-gray-400">
          <span className="h-2 w-2 rounded-full bg-[#C7F36B]" />
          Operations online
        </p>
      </div>
    </aside>
  );
}
