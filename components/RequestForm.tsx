"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createRequest, type CreateRequestState } from "@/lib/actions";
import { AREA_PRESETS } from "@/lib/geo";
import { BLOOD_TYPES, URGENCY_LEVELS, type BloodRequest } from "@/lib/types";

const initialState: CreateRequestState = { ok: false };

const URGENCY_LABELS: Record<(typeof URGENCY_LEVELS)[number], string> = {
  critical: "Critical",
  urgent: "Urgent",
  standard: "Standard",
};

export default function RequestForm({
  onCreated,
}: {
  onCreated: (request: BloodRequest) => void;
}) {
  const [state, formAction, pending] = useActionState(
    createRequest,
    initialState,
  );
  const [areaIndex, setAreaIndex] = useState(0);
  const [customLocation, setCustomLocation] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [locating, setLocating] = useState(false);
  const handledRequestId = useRef<number | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (
      state.ok &&
      state.request &&
      handledRequestId.current !== state.request.id
    ) {
      handledRequestId.current = state.request.id;
      onCreated(state.request);
      formRef.current?.reset();
      setCustomLocation(null);
    }
  }, [state, onCreated]);

  const selectedArea = AREA_PRESETS[areaIndex];
  const lat = customLocation?.lat ?? selectedArea.lat;
  const lng = customLocation?.lng ?? selectedArea.lng;

  function useMyLocation() {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCustomLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setLocating(false);
      },
      () => setLocating(false),
      { timeout: 8000 },
    );
  }

  return (
    <form
      ref={formRef}
      action={formAction}
      className="flex flex-col gap-4 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950"
    >
      <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
        Request blood
      </h2>

      <input type="hidden" name="lat" value={lat} />
      <input type="hidden" name="lng" value={lng} />

      <div className="grid grid-cols-2 gap-4">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">
            Blood type
          </span>
          <select
            name="blood_type"
            required
            defaultValue=""
            className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          >
            <option value="" disabled>
              Select
            </option>
            {BLOOD_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">
            Units needed
          </span>
          <input
            type="number"
            name="units_needed"
            min={1}
            required
            defaultValue={1}
            className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          />
        </label>
      </div>

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-zinc-700 dark:text-zinc-300">
          Urgency
        </span>
        <div className="flex gap-2">
          {URGENCY_LEVELS.map((level, i) => (
            <label
              key={level}
              className="flex flex-1 cursor-pointer items-center justify-center rounded-md border border-zinc-300 px-3 py-2 text-sm has-[:checked]:border-red-500 has-[:checked]:bg-red-50 dark:border-zinc-700 dark:has-[:checked]:bg-red-950"
            >
              <input
                type="radio"
                name="urgency"
                value={level}
                defaultChecked={i === 1}
                className="sr-only"
              />
              {URGENCY_LABELS[level]}
            </label>
          ))}
        </div>
      </label>

      <div className="grid grid-cols-2 gap-4">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">
            Hospital / requester name
          </span>
          <input
            type="text"
            name="hospital_name"
            required
            placeholder="e.g. Hospital A"
            className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">
            Contact phone
          </span>
          <input
            type="tel"
            name="contact_phone"
            required
            placeholder="e.g. 98765 43210"
            className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          />
        </label>
      </div>

      <div className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-zinc-700 dark:text-zinc-300">
          Location
        </span>
        <div className="flex gap-2">
          <select
            value={areaIndex}
            onChange={(e) => {
              setAreaIndex(Number(e.target.value));
              setCustomLocation(null);
            }}
            className="flex-1 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          >
            {AREA_PRESETS.map((area, i) => (
              <option key={area.label} value={i}>
                {area.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={useMyLocation}
            disabled={locating}
            className="rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-900"
          >
            {locating ? "Locating…" : "Use my location"}
          </button>
        </div>
        {customLocation && (
          <span className="text-xs text-zinc-500">
            Using your current location instead of {selectedArea.label}.
          </span>
        )}
      </div>

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-zinc-700 dark:text-zinc-300">
          Notes (optional)
        </span>
        <textarea
          name="notes"
          rows={2}
          placeholder="Any additional context"
          className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
        />
      </label>

      {state.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
      >
        {pending ? "Sending…" : "Send request"}
      </button>
    </form>
  );
}
