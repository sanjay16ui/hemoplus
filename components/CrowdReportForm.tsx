"use client";

import { useActionState, useEffect, useRef } from "react";
import { submitCrowdReport, type CrowdReportState } from "@/lib/actions";
import type { BloodType } from "@/lib/types";

const initialState: CrowdReportState = { ok: false };

export default function CrowdReportForm({
  bankId,
  bloodType,
  onReported,
  onCancel,
}: {
  bankId: number;
  bloodType: BloodType;
  onReported: () => void;
  onCancel: () => void;
}) {
  const [state, formAction, pending] = useActionState(
    submitCrowdReport,
    initialState,
  );
  const handledRef = useRef(false);

  useEffect(() => {
    if (state.ok && !handledRef.current) {
      handledRef.current = true;
      onReported();
    }
  }, [state, onReported]);

  return (
    <form
      action={formAction}
      className="mt-3 flex flex-col gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <input type="hidden" name="bank_id" value={bankId} />
      <input type="hidden" name="blood_type" value={bloodType} />
      <div className="flex items-center gap-2">
        <label className="text-xs text-zinc-600 dark:text-zinc-400">
          Units of {bloodType} seen at this bank
        </label>
      </div>
      <div className="flex gap-2">
        <input
          type="number"
          name="units"
          min={0}
          required
          defaultValue={0}
          className="w-24 rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm dark:border-zinc-700 dark:bg-zinc-950"
        />
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-zinc-900 px-3 py-1 text-xs font-semibold text-white hover:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
        >
          {pending ? "Reporting…" : "Submit report"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md px-3 py-1 text-xs text-zinc-600 hover:bg-zinc-200 dark:text-zinc-400 dark:hover:bg-zinc-800"
        >
          Cancel
        </button>
      </div>
      {state.error && (
        <p role="alert" className="text-xs text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
    </form>
  );
}
