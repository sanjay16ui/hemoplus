"use client";

import { Fragment, useState, useTransition } from "react";
import {
  detectConflicts,
  getForecast,
  runAssignment,
  type AssignmentComputation,
  type ConflictGroup,
} from "@/lib/actions";
import type { BloodRequest, ForecastFlag } from "@/lib/types";

export default function OpsPanel({
  activeRequest,
  onChanged,
}: {
  activeRequest: BloodRequest | null;
  onChanged: () => void;
}) {
  const [conflicts, setConflicts] = useState<ConflictGroup[] | null>(null);
  const [assignment, setAssignment] = useState<AssignmentComputation | null>(
    null,
  );
  const [forecast, setForecast] = useState<ForecastFlag | null>(null);
  const [pending, startTransition] = useTransition();

  function checkConflicts() {
    startTransition(async () => {
      setConflicts(await detectConflicts());
      onChanged();
    });
  }

  function computeAssignment() {
    startTransition(async () => {
      setAssignment(await runAssignment());
      onChanged();
    });
  }

  function checkForecast() {
    if (!activeRequest) return;
    startTransition(async () => {
      setForecast(await getForecast(activeRequest.blood_type));
      onChanged();
    });
  }

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
      <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
        Conflict, Assignment &amp; Forecast
      </h2>

      <div className="mt-3 flex flex-col gap-4">
        <div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={checkConflicts}
              disabled={pending}
              className="rounded-md border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
            >
              Check conflicts
            </button>
            <span className="text-xs text-zinc-500">
              2+ active requests competing for the same top-ranked bank
            </span>
          </div>
          {conflicts && (
            <ul className="mt-2 flex flex-col gap-1 text-sm">
              {conflicts.length === 0 ? (
                <li className="text-zinc-500 dark:text-zinc-400">
                  No conflicts detected.
                </li>
              ) : (
                conflicts.map((c, i) => (
                  <li
                    key={i}
                    className="rounded-md bg-amber-50 px-3 py-2 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                  >
                    {c.bloodType}: {c.requestLabels.join(" & ")} both target{" "}
                    {c.topBankName}
                  </li>
                ))
              )}
            </ul>
          )}
        </div>

        <div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={computeAssignment}
              disabled={pending}
              className="rounded-md border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
            >
              Run Assignment Engine
            </button>
            <span className="text-xs text-zinc-500">
              Hungarian algorithm (munkres-js), all active requests vs. banks
            </span>
          </div>
          {assignment && (
            <div className="mt-2 overflow-x-auto">
              {assignment.results.length === 0 ? (
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  No active requests to assign.
                </p>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="text-xs text-zinc-400">
                      <th className="pr-3 font-medium">Request</th>
                      <th className="pr-3 font-medium">Assigned bank</th>
                      <th className="font-medium">Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {assignment.results.map((r) => (
                      <Fragment key={r.requestId}>
                        <tr className="border-t border-zinc-100 dark:border-zinc-800">
                          <td className="py-1.5 pr-3">{r.requestLabel}</td>
                          <td className="py-1.5 pr-3">{r.bankLabel}</td>
                          <td className="py-1.5">{r.cost.toFixed(1)}</td>
                        </tr>
                        <tr>
                          <td
                            colSpan={3}
                            className="pb-2 text-xs italic text-zinc-500 dark:text-zinc-400"
                          >
                            {r.reason}
                          </td>
                        </tr>
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              )}
              {assignment.results.length > 0 && (
                <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                  Total cost: {assignment.totalCost.toFixed(1)}
                </p>
              )}
            </div>
          )}
        </div>

        <div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={checkForecast}
              disabled={pending || !activeRequest}
              className="rounded-md border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
            >
              Check forecast{activeRequest ? ` (${activeRequest.blood_type})` : ""}
            </button>
          </div>
          {forecast && (
            <p
              className={`mt-2 rounded-md px-3 py-2 text-sm ${
                forecast.trending
                  ? "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-400"
                  : "bg-zinc-50 text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400"
              }`}
            >
              {forecast.bloodType}{" "}
              {forecast.trending ? "trending low" : "stable"} — {forecast.reason}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
