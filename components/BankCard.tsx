"use client";

import { useState, useTransition } from "react";
import CrowdReportForm from "@/components/CrowdReportForm";
import { requestVerification } from "@/lib/actions";
import { formatRelativeTime } from "@/lib/time";
import type { BloodType, RankedBank } from "@/lib/types";

function stockBadge(bank: RankedBank, unitsNeeded: number) {
  if (bank.stockUnits === null) {
    return {
      label: "No reports yet",
      className:
        "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
    };
  }
  if (bank.stockUnits === 0) {
    return {
      label: "Out of stock",
      className: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400",
    };
  }
  if (bank.stockUnits < unitsNeeded) {
    return {
      label: `${bank.stockUnits} units — below what's needed`,
      className:
        "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400",
    };
  }
  return {
    label: `${bank.stockUnits} units available`,
    className:
      "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400",
  };
}

export default function BankCard({
  bank,
  bloodType,
  unitsNeeded,
  rank,
  requestId,
  onReported,
  onVerificationRequested,
}: {
  bank: RankedBank;
  bloodType: BloodType;
  unitsNeeded: number;
  rank: number;
  requestId: number;
  onReported: () => void;
  onVerificationRequested: () => void;
}) {
  const [reporting, setReporting] = useState(false);
  const [pending, startTransition] = useTransition();
  const [sent, setSent] = useState(false);
  const badge = stockBadge(bank, unitsNeeded);

  function handleVerify() {
    startTransition(async () => {
      await requestVerification(requestId, bank.id);
      setSent(true);
      onVerificationRequested();
    });
  }

  return (
    <li className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-zinc-400">#{rank}</p>
          <h3 className="font-semibold text-zinc-900 dark:text-zinc-50">
            {bank.name}
          </h3>
          {bank.address && (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              {bank.address}
            </p>
          )}
        </div>
        <span className="whitespace-nowrap text-sm font-medium text-zinc-600 dark:text-zinc-300">
          {bank.distanceKm.toFixed(1)} km
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-medium ${badge.className}`}
        >
          {bloodType}: {badge.label}
        </span>
        {bank.reportedAt && (
          <span className="text-xs text-zinc-400">
            {bank.stockSource === "bank" ? "Bank-reported" : "Crowd-reported"}{" "}
            · {formatRelativeTime(bank.reportedAt)}
          </span>
        )}
      </div>

      {bank.phone && (
        <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
          {bank.phone}
        </p>
      )}

      {reporting ? (
        <CrowdReportForm
          bankId={bank.id}
          bloodType={bloodType}
          onReported={() => {
            setReporting(false);
            onReported();
          }}
          onCancel={() => setReporting(false)}
        />
      ) : (
        <div className="mt-3 flex items-center gap-3">
          <button
            type="button"
            onClick={() => setReporting(true)}
            className="text-xs font-medium text-red-600 hover:underline dark:text-red-400"
          >
            Report current stock
          </button>
          <button
            type="button"
            onClick={handleVerify}
            disabled={pending || sent}
            className="text-xs font-medium text-blue-600 hover:underline disabled:opacity-50 dark:text-blue-400"
          >
            {sent
              ? "Verification sent"
              : pending
                ? "Sending…"
                : "Request verification"}
          </button>
        </div>
      )}
    </li>
  );
}
