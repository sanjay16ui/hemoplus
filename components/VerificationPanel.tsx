"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  listVerifications,
  resolveVerification,
} from "@/lib/actions";
import ReservationBadge from "@/components/ReservationBadge";
import { formatRelativeTime } from "@/lib/time";
import type { Verification } from "@/lib/types";

const TIMEOUT_MS = 15000;

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400",
  confirmed:
    "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400",
  declined: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400",
  timed_out:
    "bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
};

export default function VerificationPanel({
  refreshKey,
}: {
  refreshKey: number;
}) {
  const [verifications, setVerifications] = useState<Verification[]>([]);
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );
  const refreshRef = useRef<() => void>(() => {});

  const refresh = useCallback(async () => {
    const list = await listVerifications();
    setVerifications(list);
    for (const v of list) {
      if (v.status === "pending" && !timers.current.has(v.id)) {
        const elapsed = Date.now() - new Date(v.requested_at).getTime();
        const remaining = Math.max(0, TIMEOUT_MS - elapsed);
        const timer = setTimeout(async () => {
          await resolveVerification(v.id, "timed_out");
          refreshRef.current();
        }, remaining);
        timers.current.set(v.id, timer);
      }
    }
  }, []);

  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const list = await listVerifications();
      if (cancelled) return;
      setVerifications(list);
      for (const v of list) {
        if (v.status === "pending" && !timers.current.has(v.id)) {
          const elapsed = Date.now() - new Date(v.requested_at).getTime();
          const remaining = Math.max(0, TIMEOUT_MS - elapsed);
          const timer = setTimeout(async () => {
            await resolveVerification(v.id, "timed_out");
            refreshRef.current();
          }, remaining);
          timers.current.set(v.id, timer);
        }
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  useEffect(() => {
    const timerMap = timers.current;
    return () => {
      timerMap.forEach((t) => clearTimeout(t));
    };
  }, []);

  async function handleResolve(id: string, status: "confirmed" | "declined") {
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    await resolveVerification(id, status);
    refresh();
  }

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
      <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
        Verification Engine
      </h2>
      <p className="mb-3 text-xs text-zinc-500 dark:text-zinc-400">
        Simulated bank-staff screen. Pending checks auto time-out after 15s.
      </p>

      {verifications.length === 0 ? (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          No verification requests yet.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {verifications.map((v) => (
            <li
              key={v.id}
              className="flex items-center justify-between gap-3 rounded-md border border-zinc-100 p-3 text-sm dark:border-zinc-800"
            >
              <div>
                <p className="font-medium text-zinc-800 dark:text-zinc-200">
                  {v.bank_name} — {v.request_blood_type}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {v.request_hospital} · requested{" "}
                  {formatRelativeTime(v.requested_at)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {v.status === "pending" ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleResolve(v.id, "confirmed")}
                      className="rounded-md bg-green-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-green-700"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolve(v.id, "declined")}
                      className="rounded-md bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
                    >
                      Decline
                    </button>
                  </>
                ) : (
                  <div className="flex flex-col items-end gap-1">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[v.status]}`}
                    >
                      {v.status.replace("_", " ")}
                    </span>
                    {v.status === "confirmed" && (
                      <ReservationBadge requestId={v.request_id} bankId={v.bank_id} />
                    )}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
