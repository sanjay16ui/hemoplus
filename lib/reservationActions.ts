"use server";

import { supabase } from "@/lib/supabase";
import type { BloodType, Reservation } from "@/lib/types";

export async function createReservation(
  requestId: number,
  bankId: number,
  bloodType: BloodType,
  quantity: number,
): Promise<Reservation | null> {
  const { data, error } = await supabase
    .from("reservations")
    .insert({ request_id: requestId, bank_id: bankId, blood_type: bloodType, quantity })
    .select()
    .single();

  if (error || !data) return null;
  return data as Reservation;
}

export async function listReservationsForRequest(
  requestId: number,
): Promise<Reservation[]> {
  const { data } = await supabase
    .from("reservations")
    .select("*")
    .eq("request_id", requestId)
    .order("created_at", { ascending: false });

  return (data ?? []) as Reservation[];
}

export async function expireReservation(reservationId: string): Promise<void> {
  await supabase
    .from("reservations")
    .update({ status: "expired" })
    .eq("id", reservationId)
    .eq("status", "active");
}

export async function listActiveReservations(): Promise<Reservation[]> {
  const { data } = await supabase
    .from("reservations")
    .select("*")
    .eq("status", "active")
    .order("created_at", { ascending: false });

  return (data ?? []) as Reservation[];
}

export async function listAllReservations(): Promise<Reservation[]> {
  const { data } = await supabase
    .from("reservations")
    .select("*")
    .order("created_at", { ascending: false });

  return (data ?? []) as Reservation[];
}
