"use client";

import dynamic from "next/dynamic";
import { useCallback, useState } from "react";
import BankCard from "@/components/BankCard";
import RequestForm from "@/components/RequestForm";
import { getRankedBanks } from "@/lib/actions";
import type { BloodRequest, RankedBank } from "@/lib/types";

const BankMap = dynamic(() => import("@/components/BankMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[360px] items-center justify-center rounded-xl border border-zinc-200 text-sm text-zinc-400 dark:border-zinc-800">
      Loading map…
    </div>
  ),
});

export default function BloodRadar({
  onVerificationRequested,
  onRequestActive,
}: {
  onVerificationRequested: () => void;
  onRequestActive: (request: BloodRequest) => void;
}) {
  const [activeRequest, setActiveRequest] = useState<BloodRequest | null>(
    null,
  );
  const [banks, setBanks] = useState<RankedBank[]>([]);
  const [loadingBanks, setLoadingBanks] = useState(false);

  const refreshBanks = useCallback(async (request: BloodRequest) => {
    setLoadingBanks(true);
    const ranked = await getRankedBanks(
      request.blood_type,
      request.lat,
      request.lng,
    );
    setBanks(ranked);
    setLoadingBanks(false);
  }, []);

  const handleCreated = useCallback(
    (request: BloodRequest) => {
      setActiveRequest(request);
      refreshBanks(request);
      onRequestActive(request);
    },
    [refreshBanks, onRequestActive],
  );

  const handleReported = useCallback(() => {
    if (activeRequest) refreshBanks(activeRequest);
  }, [activeRequest, refreshBanks]);

  return (
    <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
      <RequestForm onCreated={handleCreated} />

      <div className="flex flex-col gap-4">
        <BankMap />

        {!activeRequest && (
          <div className="flex h-full min-h-40 items-center justify-center rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
            Submit a request to see nearby blood banks ranked by distance.
          </div>
        )}

        {activeRequest && (
          <>
            <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950">
              <p className="text-sm text-zinc-700 dark:text-zinc-300">
                Nearest banks for{" "}
                <span className="font-semibold">
                  {activeRequest.units_needed}× {activeRequest.blood_type}
                </span>{" "}
                ({activeRequest.urgency})
              </p>
              {loadingBanks && (
                <span className="text-xs text-zinc-400">Refreshing…</span>
              )}
            </div>

            <ul className="flex flex-col gap-3">
              {banks.map((bank, i) => (
                <BankCard
                  key={bank.id}
                  bank={bank}
                  bloodType={activeRequest.blood_type}
                  unitsNeeded={activeRequest.units_needed}
                  rank={i + 1}
                  requestId={activeRequest.id}
                  onReported={handleReported}
                  onVerificationRequested={onVerificationRequested}
                />
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
