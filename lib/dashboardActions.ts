"use server";

import { supabase } from "@/lib/supabase";

export interface CityHealthMetrics {
  totalRequestsToday: number;
  conflictsDetected: number;
  successfulAssignments: number;
  activeReservations: number;
  avgVerificationTimeSeconds: number | null;
}

export async function getCityHealthMetrics(): Promise<CityHealthMetrics> {
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  const startIso = startOfDay.toISOString();
  const nowIso = new Date().toISOString();

  const [
    totalRequestsRes,
    conflictsRes,
    assignmentsRes,
    reservationsRes,
    verificationsRes,
  ] = await Promise.all([
    supabase
      .from("requests")
      .select("*", { count: "exact", head: true })
      .gte("created_at", startIso),
    supabase
      .from("events")
      .select("*", { count: "exact", head: true })
      .eq("type", "conflict_detected")
      .gte("created_at", startIso),
    supabase
      .from("events")
      .select("*", { count: "exact", head: true })
      .eq("type", "assignment_computed")
      .not("request_id", "is", null)
      .gte("created_at", startIso),
    supabase
      .from("reservations")
      .select("*", { count: "exact", head: true })
      .eq("status", "active")
      .gt("expires_at", nowIso),
    supabase
      .from("verifications")
      .select("requested_at, responded_at")
      .not("responded_at", "is", null)
      .gte("requested_at", startIso),
  ]);

  const verifications = verificationsRes.data ?? [];
  let avgVerificationTimeSeconds: number | null = null;
  if (verifications.length > 0) {
    // Clamp to 0: requested_at is set by the DB server clock and
    // responded_at by the caller's clock, so near-instant demo responses
    // can occasionally show a few hundred ms of clock skew as "negative".
    const totalSeconds = verifications.reduce((sum, v) => {
      const diff =
        (new Date(v.responded_at as string).getTime() -
          new Date(v.requested_at).getTime()) /
        1000;
      return sum + Math.max(0, diff);
    }, 0);
    avgVerificationTimeSeconds = totalSeconds / verifications.length;
  }

  return {
    totalRequestsToday: totalRequestsRes.count ?? 0,
    conflictsDetected: conflictsRes.count ?? 0,
    successfulAssignments: assignmentsRes.count ?? 0,
    activeReservations: reservationsRes.count ?? 0,
    avgVerificationTimeSeconds,
  };
}
