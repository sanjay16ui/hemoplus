"use client";

import { useEffect, useState } from "react";
import { listEvents } from "@/lib/actions";
import { formatRelativeTime } from "@/lib/time";
import type { IncidentEvent } from "@/lib/types";

const TYPE_COLORS: Record<string, string> = {
  request_created: "bg-zinc-400",
  crowd_report_submitted: "bg-zinc-400",
  verification_requested: "bg-blue-500",
  verification_confirmed: "bg-green-500",
  verification_declined: "bg-red-500",
  verification_timed_out: "bg-amber-500",
  conflict_detected: "bg-amber-500",
  assignment_computed: "bg-purple-500",
  sos_sent: "bg-red-500",
  sos_responded: "bg-green-500",
  sos_declined: "bg-red-500",
  forecast_flagged: "bg-orange-500",
  agent_retrieve_context: "bg-cyan-500",
  agent_reasoning: "bg-purple-500",
  agent_action: "bg-fuchsia-500",
  agent_observe: "bg-amber-500",
  donation_confirmed: "bg-teal-500",
};

export default function IncidentTimeline({
  refreshKey,
}: {
  refreshKey: number;
}) {
  const [events, setEvents] = useState<IncidentEvent[]>([]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const data = await listEvents();
      if (!cancelled) setEvents(data);
    }
    load();
    const interval = setInterval(load, 4000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [refreshKey]);

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
      <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
        Incident Timeline
      </h2>
      <p className="mb-3 text-xs text-zinc-500 dark:text-zinc-400">
        Full event log across the pipeline.
      </p>

      {events.length === 0 ? (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          No events yet.
        </p>
      ) : (
        <ol className="flex max-h-96 flex-col gap-3 overflow-y-auto">
          {events.map((e) => (
            <li key={e.id} className="flex items-start gap-2 text-sm">
              <span
                className={`mt-1.5 h-2 w-2 flex-shrink-0 rounded-full ${TYPE_COLORS[e.type] ?? "bg-zinc-400"}`}
              />
              <div>
                <p className="text-zinc-700 dark:text-zinc-300">
                  {e.message}
                </p>
                <p className="text-xs text-zinc-400">
                  {formatRelativeTime(e.created_at)}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
