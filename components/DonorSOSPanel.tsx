"use client";

import { useCallback, useEffect, useState } from "react";
import {
  listRankedDonors,
  listSOSForRequest,
  respondToSOS,
  sendSOS,
} from "@/lib/actions";
import { runDonorEscalationAgent, type AgentRunResult } from "@/lib/agentActions";
import type { BloodRequest, RankedDonor, SosBroadcast } from "@/lib/types";

const STATUS_STYLES: Record<string, string> = {
  sent: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400",
  responded:
    "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400",
  declined: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400",
};

export default function DonorSOSPanel({
  activeRequest,
  onChanged,
}: {
  activeRequest: BloodRequest | null;
  onChanged?: () => void;
}) {
  const [donors, setDonors] = useState<RankedDonor[]>([]);
  const [broadcasts, setBroadcasts] = useState<SosBroadcast[]>([]);
  const [agentRunning, setAgentRunning] = useState(false);
  const [agentResult, setAgentResult] = useState<AgentRunResult | null>(null);

  const refresh = useCallback(async () => {
    if (!activeRequest) {
      setDonors([]);
      setBroadcasts([]);
      return;
    }
    const [donorList, sosList] = await Promise.all([
      listRankedDonors(
        activeRequest.blood_type,
        activeRequest.lat,
        activeRequest.lng,
        activeRequest.urgency,
      ),
      listSOSForRequest(activeRequest.id),
    ]);
    setDonors(donorList);
    setBroadcasts(sosList);
  }, [activeRequest]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!activeRequest) {
        if (!cancelled) {
          setDonors([]);
          setBroadcasts([]);
        }
        return;
      }
      const [donorList, sosList] = await Promise.all([
        listRankedDonors(
          activeRequest.blood_type,
          activeRequest.lat,
          activeRequest.lng,
        ),
        listSOSForRequest(activeRequest.id),
      ]);
      if (!cancelled) {
        setDonors(donorList);
        setBroadcasts(sosList);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [activeRequest]);

  async function handleSend(donorId: number) {
    if (!activeRequest) return;
    await sendSOS(activeRequest.id, donorId);
    refresh();
    onChanged?.();
  }

  async function handleRespond(sosId: string, accept: boolean) {
    await respondToSOS(sosId, accept);
    refresh();
    onChanged?.();
  }

  async function handleRunAgent() {
    if (!activeRequest || agentRunning) return;
    setAgentRunning(true);
    setAgentResult(null);
    try {
      const result = await runDonorEscalationAgent(activeRequest.id);
      setAgentResult(result);
      refresh();
      onChanged?.();
    } finally {
      setAgentRunning(false);
    }
  }

  const notifiedIds = new Set(broadcasts.map((b) => b.donor_id));

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
      <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
        Donor SOS
      </h2>
      <p className="mb-3 text-xs text-zinc-500 dark:text-zinc-400">
        Consent-based, reliability-scored, private — escalates only when
        verification fails.
      </p>

      {!activeRequest ? (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Submit a blood request to see matching donors.
        </p>
      ) : (
        <>
          <div className="mb-4 rounded-md border border-purple-200 bg-purple-50 p-3 dark:border-purple-900 dark:bg-purple-950/40">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium text-purple-900 dark:text-purple-300">
                  Agentic escalation (LangGraph + Gemini)
                </p>
                <p className="text-xs text-purple-700 dark:text-purple-400">
                  Retrieves real donors/stock, reasons about who to notify,
                  acts, observes, and loops if no one responds.
                </p>
              </div>
              <button
                type="button"
                onClick={handleRunAgent}
                disabled={agentRunning}
                className="whitespace-nowrap rounded-md bg-purple-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-purple-700 disabled:opacity-50"
              >
                {agentRunning ? "Agent running…" : "Run Agent Escalation"}
              </button>
            </div>
            {agentResult && (
              <div className="mt-2 rounded-md bg-white/70 p-2 text-xs text-purple-900 dark:bg-black/20 dark:text-purple-200">
                <p>
                  <span className="font-semibold">
                    {agentResult.resolved
                      ? "Resolved: "
                      : "No response yet: "}
                  </span>
                  Notified {agentResult.notifiedDonorNames.join(", ") || "no one"}{" "}
                  over {agentResult.iterations} iteration(s).
                </p>
                <p className="mt-1 italic">{agentResult.reasoning}</p>
              </div>
            )}
          </div>

          <ul className="flex flex-col gap-2">
            {donors.map((donor) => (
              <li
                key={donor.id}
                className="flex items-center justify-between gap-3 rounded-md border border-zinc-100 p-3 text-sm dark:border-zinc-800"
              >
                <div>
                  <p className="font-medium text-zinc-800 dark:text-zinc-200">
                    {donor.name} · {donor.blood_type}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {donor.mlLikelihood != null
                      ? `Predicted response likelihood: ${Math.round(donor.mlLikelihood * 100)}%`
                      : `Reliability ${donor.reliability_score}`}{" "}
                    · {donor.distanceKm.toFixed(1)} km
                  </p>
                </div>
                <button
                  type="button"
                  disabled={notifiedIds.has(donor.id)}
                  onClick={() => handleSend(donor.id)}
                  className="rounded-md bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                >
                  {notifiedIds.has(donor.id) ? "Notified" : "Send SOS"}
                </button>
              </li>
            ))}
            {donors.length === 0 && (
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                No consenting donors found for {activeRequest.blood_type}.
              </p>
            )}
          </ul>

          {broadcasts.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Broadcasts
              </p>
              <ul className="flex flex-col gap-2">
                {broadcasts.map((b) => (
                  <li
                    key={b.id}
                    className="flex items-center justify-between gap-3 rounded-md border border-zinc-100 p-2 text-xs dark:border-zinc-800"
                  >
                    <span>{b.donor?.name}</span>
                    {b.status === "sent" ? (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleRespond(b.id, true)}
                          className="rounded bg-green-600 px-2 py-0.5 text-white hover:bg-green-700"
                        >
                          Simulate accept
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRespond(b.id, false)}
                          className="rounded bg-red-600 px-2 py-0.5 text-white hover:bg-red-700"
                        >
                          Simulate decline
                        </button>
                      </div>
                    ) : (
                      <span
                        className={`rounded-full px-2 py-0.5 font-medium ${STATUS_STYLES[b.status]}`}
                      >
                        {b.status}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}
