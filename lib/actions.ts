"use server";

import munkres from "munkres-js";
import { supabase } from "@/lib/supabase";
import { createReservation } from "@/lib/reservationActions";
import { predictDonorLikelihoods } from "@/lib/mlDonorRanking";
import {
  BLOOD_TYPES,
  URGENCY_LEVELS,
  type AssignedPair,
  type AssignmentResult,
  type Bank,
  type BloodRequest,
  type BloodType,
  type Donor,
  type ForecastFlag,
  type IncidentEvent,
  type MapBank,
  type RankedBank,
  type RankedDonor,
  type SosBroadcast,
  type StockSource,
  type Urgency,
  type Verification,
  type VerificationStatus,
} from "@/lib/types";
import { haversineKm } from "@/lib/geo";

async function logEvent(
  requestId: number | null,
  type: string,
  message: string,
): Promise<void> {
  await supabase.from("events").insert({ request_id: requestId, type, message });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapVerification(row: any): Verification {
  return {
    id: row.id,
    request_id: row.request_id,
    bank_id: row.bank_id,
    status: row.status,
    requested_at: row.requested_at,
    responded_at: row.responded_at,
    bank_name: row.banks?.name,
    request_blood_type: row.requests?.blood_type,
    request_hospital: row.requests?.hospital_name,
  };
}

export interface CreateRequestState {
  ok: boolean;
  error?: string;
  request?: BloodRequest;
}

export async function createRequest(
  _prevState: CreateRequestState,
  formData: FormData,
): Promise<CreateRequestState> {
  const blood_type = formData.get("blood_type") as string;
  const units_needed = Number(formData.get("units_needed"));
  const urgency = formData.get("urgency") as string;
  const hospital_name = ((formData.get("hospital_name") as string) || "").trim();
  const contact_phone = ((formData.get("contact_phone") as string) || "").trim();
  const lat = Number(formData.get("lat"));
  const lng = Number(formData.get("lng"));
  const notes = ((formData.get("notes") as string) || "").trim();

  if (!BLOOD_TYPES.includes(blood_type as BloodType)) {
    return { ok: false, error: "Select a valid blood type." };
  }
  if (!Number.isFinite(units_needed) || units_needed < 1) {
    return { ok: false, error: "Units needed must be at least 1." };
  }
  if (!URGENCY_LEVELS.includes(urgency as Urgency)) {
    return { ok: false, error: "Select a valid urgency level." };
  }
  if (!hospital_name) {
    return { ok: false, error: "Hospital / requester name is required." };
  }
  if (!contact_phone) {
    return { ok: false, error: "Contact phone is required." };
  }
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return { ok: false, error: "Select a location." };
  }

  const { data, error } = await supabase
    .from("requests")
    .insert({
      blood_type,
      units_needed,
      urgency,
      hospital_name,
      contact_phone,
      lat,
      lng,
      notes: notes || null,
    })
    .select()
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Could not create request." };
  }

  await logEvent(
    data.id,
    "request_created",
    `${hospital_name} requested ${units_needed}x ${blood_type} (${urgency}).`,
  );

  return { ok: true, request: data as BloodRequest };
}

export interface CrowdReportState {
  ok: boolean;
  error?: string;
}

export async function submitCrowdReport(
  _prevState: CrowdReportState,
  formData: FormData,
): Promise<CrowdReportState> {
  const bank_id = Number(formData.get("bank_id"));
  const blood_type = formData.get("blood_type") as string;
  const units = Number(formData.get("units"));

  if (!Number.isFinite(bank_id)) {
    return { ok: false, error: "Missing bank." };
  }
  if (!BLOOD_TYPES.includes(blood_type as BloodType)) {
    return { ok: false, error: "Select a valid blood type." };
  }
  if (!Number.isFinite(units) || units < 0) {
    return { ok: false, error: "Units must be zero or more." };
  }

  const { error } = await supabase.from("bank_stock").insert({
    bank_id,
    blood_type,
    units,
    source: "crowd",
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  await logEvent(
    null,
    "crowd_report_submitted",
    `Crowd report: ${units} units of ${blood_type} at a nearby bank.`,
  );

  return { ok: true };
}

export async function getRankedBanks(
  bloodType: BloodType,
  lat: number,
  lng: number,
): Promise<RankedBank[]> {
  const { data: banks, error: banksError } = await supabase
    .from("banks")
    .select("id, name, address, lat, lng, phone");

  if (banksError || !banks) {
    return [];
  }

  const { data: stock } = await supabase
    .from("bank_stock")
    .select("bank_id, units, source, reported_at")
    .eq("blood_type", bloodType)
    .order("reported_at", { ascending: false });

  const latestByBank = new Map<
    number,
    { units: number; source: StockSource; reported_at: string }
  >();
  for (const row of stock ?? []) {
    if (!latestByBank.has(row.bank_id)) {
      latestByBank.set(row.bank_id, {
        units: row.units,
        source: row.source as StockSource,
        reported_at: row.reported_at,
      });
    }
  }

  // Banks without geocoded lat/lng can't be distance-ranked yet.
  const ranked: RankedBank[] = (banks as Bank[])
    .filter((bank): bank is Bank & { lat: number; lng: number } =>
      typeof bank.lat === "number" && typeof bank.lng === "number",
    )
    .map((bank) => {
      const latest = latestByBank.get(bank.id);
      return {
        ...bank,
        distanceKm: haversineKm(lat, lng, bank.lat, bank.lng),
        stockUnits: latest?.units ?? null,
        stockSource: latest?.source ?? null,
        reportedAt: latest?.reported_at ?? null,
      };
    });

  ranked.sort((a, b) => a.distanceKm - b.distanceKm);
  return ranked;
}

export async function listBanksForMap(): Promise<MapBank[]> {
  const { data } = await supabase
    .from("banks")
    .select("id, name, lat, lng, distance, blood_type, stock_count, confidence");

  return ((data ?? []) as MapBank[]).filter(
    (b): b is MapBank => typeof b.lat === "number" && typeof b.lng === "number",
  );
}

// Read-only: maps each assigned request to the bank that confirmed it, for
// drawing connector lines on the map. Does not touch verification/assignment
// logic — it only reads their existing results.
export async function listAssignedPairs(): Promise<AssignedPair[]> {
  const { data: assignedRequests } = await supabase
    .from("requests")
    .select("id, lat, lng")
    .eq("status", "assigned");

  if (!assignedRequests?.length) return [];

  const { data: confirmedVerifications } = await supabase
    .from("verifications")
    .select("request_id, bank_id")
    .eq("status", "confirmed")
    .in(
      "request_id",
      assignedRequests.map((r) => r.id),
    );

  const { data: banks } = await supabase.from("banks").select("id, lat, lng");

  const bankById = new Map((banks ?? []).map((b) => [b.id, b]));
  const bankIdByRequest = new Map(
    (confirmedVerifications ?? []).map((v) => [v.request_id, v.bank_id]),
  );

  const pairs: AssignedPair[] = [];
  for (const req of assignedRequests) {
    const bankId = bankIdByRequest.get(req.id);
    if (bankId === undefined) continue;
    const bank = bankById.get(bankId);
    if (!bank || typeof bank.lat !== "number" || typeof bank.lng !== "number") {
      continue;
    }
    pairs.push({
      requestId: req.id,
      requestLat: req.lat,
      requestLng: req.lng,
      bankId,
      bankLat: bank.lat,
      bankLng: bank.lng,
    });
  }
  return pairs;
}

// ---------------------------------------------------------------------------
// Phase 2: Verification Engine
// ---------------------------------------------------------------------------

export async function requestVerification(
  requestId: number,
  bankId: number,
): Promise<Verification | null> {
  const { data, error } = await supabase
    .from("verifications")
    .insert({ request_id: requestId, bank_id: bankId })
    .select("*, banks(name), requests(blood_type, hospital_name)")
    .single();

  if (error || !data) return null;

  await supabase
    .from("requests")
    .update({ status: "verifying" })
    .eq("id", requestId);

  await logEvent(
    requestId,
    "verification_requested",
    `Verification requested from ${data.banks?.name ?? "bank"} for ${data.requests?.blood_type ?? ""}.`,
  );

  return mapVerification(data);
}

export async function resolveVerification(
  verificationId: string,
  status: VerificationStatus,
): Promise<Verification | null> {
  const { data, error } = await supabase
    .from("verifications")
    .update({ status, responded_at: new Date().toISOString() })
    .eq("id", verificationId)
    .select("*, banks(name), requests(blood_type, hospital_name, units_needed)")
    .single();

  if (error || !data) return null;

  if (status === "confirmed") {
    await supabase
      .from("requests")
      .update({ status: "assigned" })
      .eq("id", data.request_id);

    if (data.requests?.blood_type && data.requests?.units_needed) {
      await createReservation(
        data.request_id,
        data.bank_id,
        data.requests.blood_type,
        data.requests.units_needed,
      );
    }
  }

  const verb =
    status === "confirmed"
      ? "confirmed"
      : status === "declined"
        ? "declined"
        : "timed out on";

  await logEvent(
    data.request_id,
    `verification_${status}`,
    `${data.banks?.name ?? "Bank"} ${verb} stock for ${data.requests?.blood_type ?? ""}.`,
  );

  return mapVerification(data);
}

export async function listVerifications(): Promise<Verification[]> {
  const { data } = await supabase
    .from("verifications")
    .select("*, banks(name), requests(blood_type, hospital_name)")
    .order("requested_at", { ascending: false })
    .limit(20);

  return (data ?? []).map(mapVerification);
}

export async function listActiveRequests(): Promise<BloodRequest[]> {
  const { data } = await supabase
    .from("requests")
    .select("*")
    .in("status", ["open", "verifying"])
    .order("created_at", { ascending: false });

  return (data ?? []) as BloodRequest[];
}

// ---------------------------------------------------------------------------
// Phase 3: Conflict Detection
// ---------------------------------------------------------------------------

export interface ConflictGroup {
  bloodType: BloodType;
  requestLabels: string[];
  topBankName: string;
}

export async function detectConflicts(): Promise<ConflictGroup[]> {
  const { data: activeRequests } = await supabase
    .from("requests")
    .select("*")
    .in("status", ["open", "verifying"]);

  if (!activeRequests || activeRequests.length < 2) return [];

  const byBloodType = new Map<string, BloodRequest[]>();
  for (const req of activeRequests as BloodRequest[]) {
    const list = byBloodType.get(req.blood_type) ?? [];
    list.push(req);
    byBloodType.set(req.blood_type, list);
  }

  const conflicts: ConflictGroup[] = [];

  for (const [bloodType, reqs] of byBloodType) {
    if (reqs.length < 2) continue;

    const topBanks = await Promise.all(
      reqs.map(async (req) => {
        const ranked = await getRankedBanks(
          req.blood_type,
          req.lat,
          req.lng,
        );
        return ranked[0] ?? null;
      }),
    );

    const bankCounts = new Map<number, number>();
    topBanks.forEach((b) => {
      if (!b) return;
      bankCounts.set(b.id, (bankCounts.get(b.id) ?? 0) + 1);
    });

    for (const [bankId, count] of bankCounts) {
      if (count < 2) continue;
      const bank = topBanks.find((b) => b?.id === bankId);
      if (!bank) continue;

      const group: ConflictGroup = {
        bloodType: bloodType as BloodType,
        requestLabels: reqs.map(
          (r) => `${r.hospital_name} (${r.units_needed}u)`,
        ),
        topBankName: bank.name,
      };
      conflicts.push(group);

      await logEvent(
        null,
        "conflict_detected",
        `Conflict: ${group.requestLabels.join(" & ")} both target ${bank.name} for ${bloodType}.`,
      );
    }
  }

  return conflicts;
}

// ---------------------------------------------------------------------------
// Phase 4: Assignment Engine (Hungarian algorithm)
// ---------------------------------------------------------------------------

export interface AssignmentComputation {
  results: AssignmentResult[];
  totalCost: number;
}

const URGENCY_WEIGHT: Record<Urgency, number> = {
  critical: 0,
  urgent: 5,
  standard: 10,
};

export async function runAssignment(): Promise<AssignmentComputation> {
  const { data: activeRequests } = await supabase
    .from("requests")
    .select("*")
    .in("status", ["open", "verifying"])
    .order("created_at", { ascending: true });

  const { data: rawBanks } = await supabase.from("banks").select("*");

  const banks = ((rawBanks ?? []) as Bank[]).filter(
    (bank): bank is Bank & { lat: number; lng: number } =>
      typeof bank.lat === "number" && typeof bank.lng === "number",
  );

  if (!activeRequests?.length || !banks.length) {
    return { results: [], totalCost: 0 };
  }

  const { data: stockRows } = await supabase
    .from("bank_stock")
    .select("bank_id, blood_type, units, reported_at")
    .order("reported_at", { ascending: false });

  const latestStock = new Map<string, number>();
  for (const row of stockRows ?? []) {
    const key = `${row.bank_id}_${row.blood_type}`;
    if (!latestStock.has(key)) latestStock.set(key, row.units);
  }

  const requests = activeRequests as BloodRequest[];

  const costMatrix = requests.map((req) =>
    banks.map((bank) => {
      const distance = haversineKm(req.lat, req.lng, bank.lat, bank.lng);
      const units = latestStock.get(`${bank.id}_${req.blood_type}`) ?? 0;
      const stockPenalty =
        units >= req.units_needed ? 0 : units > 0 ? 30 : 100;
      return distance + URGENCY_WEIGHT[req.urgency] + stockPenalty;
    }),
  );

  const indices = munkres(costMatrix);

  const rawResults = indices
    .filter(([r, c]) => r < requests.length && c < banks.length)
    .map(([r, c]) => {
      const req = requests[r];
      const bank = banks[c];
      return {
        requestId: req.id,
        bankId: bank.id,
        requestLabel: `${req.hospital_name} (${req.blood_type} x${req.units_needed})`,
        bankLabel: bank.name,
        cost: costMatrix[r][c],
      };
    });

  const assignedBankIds = new Set(rawResults.map((r) => r.bankId));

  const results: AssignmentResult[] = rawResults.map((r) => {
    const req = requests.find((x) => x.id === r.requestId)!;
    const bank = banks.find((b) => b.id === r.bankId)!;
    return {
      ...r,
      reason: buildAssignmentReason(req, banks, bank, latestStock, assignedBankIds),
    };
  });

  const totalCost = results.reduce((sum, r) => sum + r.cost, 0);

  if (results.length) {
    await logEvent(
      null,
      "assignment_computed",
      `Assignment Engine matched ${results.length} request(s) to banks via the Hungarian algorithm (total cost ${totalCost.toFixed(1)}).`,
    );
    for (const r of results) {
      await logEvent(
        r.requestId,
        "assignment_computed",
        `${r.requestLabel} → ${r.bankLabel}: ${r.reason}`,
      );
    }
  }

  return { results, totalCost };
}

function buildAssignmentReason(
  req: BloodRequest,
  banks: (Bank & { lat: number; lng: number })[],
  chosenBank: Bank & { lat: number; lng: number },
  latestStock: Map<string, number>,
  assignedBankIds: Set<number>,
): string {
  const candidates = banks.map((bank) => {
    const distance = haversineKm(req.lat, req.lng, bank.lat, bank.lng);
    const units = latestStock.get(`${bank.id}_${req.blood_type}`) ?? 0;
    return { bank, distance, units };
  });

  const chosen = candidates.find((c) => c.bank.id === chosenBank.id)!;
  const nearest = [...candidates].sort((a, b) => a.distance - b.distance)[0];
  const chosenHasEnough = chosen.units >= req.units_needed;

  if (nearest.bank.id === chosen.bank.id) {
    return `Assigned to ${chosen.bank.name} — nearest bank ${
      chosenHasEnough ? "with sufficient" : "with the best available"
    } ${req.blood_type} stock (${chosen.distance.toFixed(1)}km, ${chosen.units} unit(s)).`;
  }

  const nearestHasEnough = nearest.units >= req.units_needed;
  let nearestReason: string;
  if (!nearestHasEnough) {
    nearestReason = `understocked (${nearest.units} unit(s))`;
  } else if (assignedBankIds.has(nearest.bank.id) && nearest.bank.id !== chosen.bank.id) {
    nearestReason = "already assigned to another request in this batch";
  } else {
    nearestReason = "a higher urgency-weighted cost overall";
  }

  return `Assigned to ${chosen.bank.name} (${chosen.distance.toFixed(1)}km, ${chosen.units} unit(s)) — ${nearest.bank.name} was closer (${nearest.distance.toFixed(1)}km) but ${nearestReason}.`;
}

// ---------------------------------------------------------------------------
// Phase 5: Donor SOS
// ---------------------------------------------------------------------------

export async function listRankedDonors(
  bloodType: BloodType,
  lat: number,
  lng: number,
  urgency: Urgency = "urgent",
): Promise<RankedDonor[]> {
  const { data } = await supabase
    .from("donors")
    .select("*")
    .eq("blood_type", bloodType)
    .eq("consent", true);

  const ranked: RankedDonor[] = ((data ?? []) as Donor[])
    .map((d) => ({ ...d, distanceKm: haversineKm(lat, lng, d.lat, d.lng) }))
    .sort(
      (a, b) =>
        b.reliability_score - a.reliability_score || a.distanceKm - b.distanceKm,
    );

  // ML-based re-ranking: additive only. Any failure here (missing venv,
  // model load error, timeout) leaves `ranked` exactly as computed above.
  const likelihoods = await predictDonorLikelihoods(
    ranked.map((d) => ({
      donor_id: d.id,
      reliability_score: d.reliability_score,
      distanceKm: d.distanceKm,
      bloodType: d.blood_type,
      urgency,
    })),
  );

  if (!likelihoods) return ranked;

  for (const donor of ranked) {
    donor.mlLikelihood = likelihoods.get(donor.id) ?? null;
  }

  return ranked.sort(
    (a, b) => (b.mlLikelihood ?? -1) - (a.mlLikelihood ?? -1),
  );
}

export async function sendSOS(
  requestId: number,
  donorId: number,
): Promise<SosBroadcast | null> {
  const { data, error } = await supabase
    .from("sos_broadcasts")
    .insert({ request_id: requestId, donor_id: donorId })
    .select("*, donors(name, phone, reliability_score, blood_type, lat, lng, consent)")
    .single();

  if (error || !data) return null;

  await logEvent(
    requestId,
    "sos_sent",
    `Donor SOS sent to ${data.donors?.name ?? "a donor"}.`,
  );

  return { ...data, donor: data.donors } as unknown as SosBroadcast;
}

export async function respondToSOS(
  sosId: string,
  accept: boolean,
): Promise<SosBroadcast | null> {
  const { data, error } = await supabase
    .from("sos_broadcasts")
    .update({
      status: accept ? "responded" : "declined",
      responded_at: new Date().toISOString(),
    })
    .eq("id", sosId)
    .select("*, donors(name, phone, reliability_score, blood_type, lat, lng, consent)")
    .single();

  if (error || !data) return null;

  await logEvent(
    data.request_id,
    accept ? "sos_responded" : "sos_declined",
    `Donor ${data.donors?.name ?? ""} ${accept ? "responded to" : "declined"} the SOS.`,
  );

  return { ...data, donor: data.donors } as unknown as SosBroadcast;
}

export async function listSOSForRequest(
  requestId: number,
): Promise<SosBroadcast[]> {
  const { data } = await supabase
    .from("sos_broadcasts")
    .select("*, donors(name, phone, reliability_score, blood_type, lat, lng, consent)")
    .eq("request_id", requestId)
    .order("sent_at", { ascending: false });

  return ((data ?? []) as unknown[]).map(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (row: any) => ({ ...row, donor: row.donors }) as SosBroadcast,
  );
}

// ---------------------------------------------------------------------------
// Phase 6: Forecast Engine (rule-based)
// ---------------------------------------------------------------------------

export async function getForecast(bloodType: BloodType): Promise<ForecastFlag> {
  const { data } = await supabase
    .from("bank_stock")
    .select("units, reported_at")
    .eq("blood_type", bloodType)
    .order("reported_at", { ascending: false })
    .limit(20);

  const rows = data ?? [];
  const zeroReports = rows.filter((r) => r.units === 0).length;
  const avgUnits = rows.length
    ? rows.reduce((sum, r) => sum + r.units, 0) / rows.length
    : 0;

  const trending = rows.length > 0 && (zeroReports >= 2 || avgUnits < 4);
  const reason = trending
    ? `${zeroReports} recent report(s) show zero stock; average reported units is ${avgUnits.toFixed(1)}.`
    : `Average reported units across recent reports is ${avgUnits.toFixed(1)}.`;

  const flag: ForecastFlag = { bloodType, trending, reason };

  if (trending) {
    await logEvent(
      null,
      "forecast_flagged",
      `${bloodType} trending low — ${reason}`,
    );
  }

  return flag;
}

// ---------------------------------------------------------------------------
// Phase 7: Incident Timeline
// ---------------------------------------------------------------------------

export async function listEvents(): Promise<IncidentEvent[]> {
  const { data } = await supabase
    .from("events")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);

  return (data ?? []) as IncidentEvent[];
}
