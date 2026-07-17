"use client";

import { useEffect, useRef, useState } from "react";
import {
  expireReservation,
  listReservationsForRequest,
} from "@/lib/reservationActions";
import type { Reservation } from "@/lib/types";

function formatRemaining(ms: number): string {
  if (ms <= 0) return "0:00";
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export default function ReservationBadge({
  requestId,
  bankId,
}: {
  requestId: number;
  bankId: number;
}) {
  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const expiredRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    listReservationsForRequest(requestId).then((reservations) => {
      if (cancelled) return;
      const match = reservations.find((r) => r.bank_id === bankId);
      if (match) setReservation(match);
    });
    return () => {
      cancelled = true;
    };
  }, [requestId, bankId]);

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!reservation || reservation.status !== "active" || expiredRef.current) return;
    const remaining = new Date(reservation.expires_at).getTime() - now;
    if (remaining <= 0) {
      expiredRef.current = true;
      expireReservation(reservation.id);
    }
  }, [now, reservation]);

  if (!reservation) return null;

  const remainingMs = new Date(reservation.expires_at).getTime() - now;
  const isActive = reservation.status === "active" && remainingMs > 0;

  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs font-medium ${
        isActive
          ? "bg-cyan-100 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-400"
          : "bg-zinc-200 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-500"
      }`}
    >
      {isActive
        ? `Reserved: ${reservation.quantity}u — ${formatRemaining(remainingMs)}`
        : "Reservation expired"}
    </span>
  );
}
