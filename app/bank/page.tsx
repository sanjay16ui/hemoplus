"use client";

import { useEffect, useState, type FormEvent } from "react";
import { listBanksForMap } from "@/lib/actions";
import { generateDonationQR, type DonationQR } from "@/lib/donationActions";
import { BLOOD_TYPES } from "@/lib/types";
import type { BloodType, MapBank } from "@/lib/types";

export default function BankPortalPage() {
  const [banks, setBanks] = useState<MapBank[]>([]);
  const [bankId, setBankId] = useState<number | "">("");
  const [bloodType, setBloodType] = useState<BloodType>(BLOOD_TYPES[0]);
  const [units, setUnits] = useState(1);
  const [pending, setPending] = useState(false);
  const [qr, setQr] = useState<DonationQR | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listBanksForMap().then((list) => {
      setBanks(list);
      if (list.length) setBankId(list[0].id);
    });
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (bankId === "" || units < 1) return;
    setPending(true);
    setError(null);
    setQr(null);
    try {
      const result = await generateDonationQR(bankId, bloodType, units);
      setQr(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate QR code.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-6 px-6 py-10">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">
          Bank Portal
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Confirm a donation and generate a single-use QR the donor can scan
          to verify it.
        </p>
      </header>

      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-4 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950"
      >
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">
            Bank
          </span>
          <select
            value={bankId}
            onChange={(e) => setBankId(Number(e.target.value))}
            className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          >
            {banks.map((bank) => (
              <option key={bank.id} value={bank.id}>
                {bank.name}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-4">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium text-zinc-700 dark:text-zinc-300">
              Blood type
            </span>
            <select
              value={bloodType}
              onChange={(e) =>
                setBloodType(e.target.value as (typeof BLOOD_TYPES)[number])
              }
              className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            >
              {BLOOD_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium text-zinc-700 dark:text-zinc-300">
              Units donated
            </span>
            <input
              type="number"
              min={1}
              value={units}
              onChange={(e) => setUnits(Number(e.target.value))}
              className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={pending || bankId === ""}
          className="rounded-md bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
        >
          {pending ? "Generating…" : "Confirm Donation"}
        </button>

        {error && (
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        )}
      </form>

      {qr && (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-zinc-200 bg-white p-5 text-center dark:border-zinc-800 dark:bg-zinc-950">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qr.qrDataUrl}
            alt="Donation confirmation QR code"
            width={240}
            height={240}
          />
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Single-use — expires in {qr.expiresInMinutes} minutes.
          </p>
          <a
            href={qr.confirmUrl}
            className="break-all text-xs text-cyan-700 hover:underline dark:text-cyan-400"
          >
            {qr.confirmUrl}
          </a>
        </div>
      )}
    </div>
  );
}
