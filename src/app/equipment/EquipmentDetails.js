
"use client";

import { useEffect, useState } from "react";

export default function EquipmentDetails({ equipmentId, onClose }) {
  const [equipment, setEquipment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function fetchDetails() {
      try {
        const response = await fetch(`/api/equipment/${equipmentId}`, {
          credentials: "include",
        });

        const result = await response.json();

        if (!response.ok || result.success === false) {
          throw new Error(result.message || "Unable to load equipment.");
        }

        const data = result.data ?? result;

        if (active) {
          setEquipment(data.equipment);
        }
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchDetails();

    return () => {
      active = false;
    };
  }, [equipmentId]);

  function formatDate(value) {
    if (!value) return "Not recorded";

    return new Date(value).toLocaleString();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#111421] p-6">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-white">
            Equipment Details
          </h2>

          <button
            onClick={onClose}
            className="text-2xl text-gray-400 hover:text-white"
          >
            ×
          </button>
        </div>

        {loading ? (
          <p className="py-8 text-center text-gray-400">
            Loading equipment details...
          </p>
        ) : error ? (
          <p className="rounded-lg bg-red-500/10 p-4 text-red-300">
            {error}
          </p>
        ) : equipment ? (
          <div className="space-y-4">
            {[
              ["Equipment Name", equipment.equipment_name],
              ["Equipment Code", equipment.equipment_code],
              ["Equipment Type", equipment.equipment_type],
              ["Terminal", equipment.terminal_name],
              ["Terminal Code", equipment.terminal_code],
              ["Status", equipment.status],
              ["Last Maintenance", formatDate(equipment.last_maintenance)],
              ["Created At", formatDate(equipment.created_at)],
            ].map(([label, value]) => (
              <div
                key={label}
                className="flex justify-between gap-4 border-b border-white/10 pb-3"
              >
                <span className="text-sm text-gray-400">{label}</span>
                <span className="text-right text-sm font-medium text-white">
                  {value || "Not available"}
                </span>
              </div>
            ))}
          </div>
        ) : null}

        <button
          onClick={onClose}
          className="mt-6 w-full rounded-lg border border-white/10 py-2.5 text-gray-300 hover:bg-white/5"
        >
          Close
        </button>
      </div>
    </div>
  );
}
