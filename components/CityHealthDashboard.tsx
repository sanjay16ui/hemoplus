"use client";

import { useEffect, useState } from "react";
import {
  getCityHealthMetrics,
  type CityHealthMetrics,
} from "@/lib/dashboardActions";

function formatDuration(seconds: number | null): string {
  if (seconds === null) return "—";
  if (seconds < 60) return `${Math.round(seconds)}s`;
  return `${Math.round(seconds / 60)}m`;
}

const TILES: {
  key: keyof CityHealthMetrics;
  label: string;
  format?: (v: CityHealthMetrics[keyof CityHealthMetrics]) => string;
}[] = [
  { key: "totalRequestsToday", label: "Requests today" },
  { key: "conflictsDetected", label: "Conflicts detected" },
  { key: "successfulAssignments", label: "Successful assignments" },
  { key: "activeReservations", label: "Active reservations" },
  {
    key: "avgVerificationTimeSeconds",
    label: "Avg. verification time",
    format: (v) => formatDuration(v as number | null),
  },
];

export default function CityHealthDashboard({
  refreshKey,
}: {
  refreshKey: number;
}) {
  const [metrics, setMetrics] = useState<CityHealthMetrics | null>(null);

  useEffect(() => {
    let cancelled = false;
    getCityHealthMetrics().then((m) => {
      if (!cancelled) setMetrics(m);
    });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
      <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
        City Health Dashboard
      </h2>
      <p className="mb-3 text-xs text-zinc-500 dark:text-zinc-400">
        Read-only aggregate metrics from live data.
      </p>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {TILES.map((tile) => (
          <div
            key={tile.key}
            className="rounded-lg border border-zinc-100 p-3 text-center dark:border-zinc-800"
          >
            <p className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">
              {metrics
                ? tile.format
                  ? tile.format(metrics[tile.key])
                  : String(metrics[tile.key])
                : "…"}
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              {tile.label}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
