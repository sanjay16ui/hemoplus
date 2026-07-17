export const BLOOD_TYPES = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
] as const;

export type BloodType = (typeof BLOOD_TYPES)[number];

export const URGENCY_LEVELS = ["critical", "urgent", "standard"] as const;

export type Urgency = (typeof URGENCY_LEVELS)[number];

// requests.id is bigint (matches the pre-existing banks/donors tables in
// this project), not uuid.
export interface BloodRequest {
  id: number;
  blood_type: BloodType;
  units_needed: number;
  urgency: Urgency;
  hospital_name: string;
  contact_phone: string;
  lat: number;
  lng: number;
  notes: string | null;
  status: string;
  created_at: string;
}

// banks.id is a bigint identity column (Supabase default), not a uuid —
// this table pre-existed the app and was migrated in place, not dropped.
export interface Bank {
  id: number;
  name: string;
  address: string | null;
  lat: number | null;
  lng: number | null;
  phone: string | null;
}

// Confidence label from the bank's own pre-existing data (not the
// Verification Engine's own confirm/decline flow).
export type BankConfidence = "verified" | "fresh" | "aging" | "unknown";

export interface MapBank {
  id: number;
  name: string;
  lat: number;
  lng: number;
  distance: number | null;
  blood_type: BloodType | null;
  stock_count: number | null;
  confidence: BankConfidence | null;
}

export interface AssignedPair {
  requestId: number;
  requestLat: number;
  requestLng: number;
  bankId: number;
  bankLat: number;
  bankLng: number;
}

export type StockSource = "bank" | "crowd";

export interface RankedBank extends Bank {
  distanceKm: number;
  stockUnits: number | null;
  stockSource: StockSource | null;
  reportedAt: string | null;
}

export type VerificationStatus =
  | "pending"
  | "confirmed"
  | "declined"
  | "timed_out";

export interface Verification {
  id: string;
  request_id: number;
  bank_id: number;
  status: VerificationStatus;
  requested_at: string;
  responded_at: string | null;
  bank_name?: string;
  request_blood_type?: BloodType;
  request_hospital?: string;
}

// donors.id is bigint too.
export interface Donor {
  id: number;
  name: string;
  phone: string;
  blood_type: BloodType;
  lat: number;
  lng: number;
  reliability_score: number;
  consent: boolean;
}

export interface RankedDonor extends Donor {
  distanceKm: number;
  // Set only when the ML donor-response model successfully scored this
  // donor (0-1). Null/undefined means ranking fell back to reliability
  // score — the UI should reflect that distinction, not hide it.
  mlLikelihood?: number | null;
}

export type SosStatus = "sent" | "responded" | "declined";

export interface SosBroadcast {
  id: string;
  request_id: number;
  donor_id: number;
  status: SosStatus;
  sent_at: string;
  responded_at: string | null;
  donor?: Donor;
}

export interface IncidentEvent {
  id: string;
  request_id: number | null;
  type: string;
  message: string;
  created_at: string;
}

export type ReservationStatus = "active" | "expired" | "fulfilled";

export interface Reservation {
  id: string;
  request_id: number;
  bank_id: number;
  blood_type: BloodType;
  quantity: number;
  created_at: string;
  expires_at: string;
  status: ReservationStatus;
}

export interface AssignmentResult {
  requestId: number;
  bankId: number;
  requestLabel: string;
  bankLabel: string;
  cost: number;
  reason: string;
}

export interface ForecastFlag {
  bloodType: BloodType;
  trending: boolean;
  reason: string;
}
