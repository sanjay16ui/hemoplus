import { createHash, createHmac, timingSafeEqual } from "crypto";
import type { BloodType } from "@/lib/types";

const SECRET = process.env.QR_SIGNING_SECRET;
const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

export interface DonationTokenPayload {
  bank_id: number;
  blood_type: BloodType;
  units: number;
  ts: number;
}

function sign(payloadStr: string): string {
  if (!SECRET) throw new Error("QR_SIGNING_SECRET is not set.");
  return createHmac("sha256", SECRET).update(payloadStr).digest("base64url");
}

export function generateDonationToken(payload: DonationTokenPayload): string {
  const payloadStr = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${payloadStr}.${sign(payloadStr)}`;
}

export type VerifyResult =
  | { valid: true; payload: DonationTokenPayload }
  | { valid: false; reason: string };

export function verifyDonationToken(token: string): VerifyResult {
  const parts = token.split(".");
  if (parts.length !== 2) return { valid: false, reason: "Malformed token." };
  const [payloadStr, signature] = parts;

  let expectedSignature: string;
  try {
    expectedSignature = sign(payloadStr);
  } catch {
    return { valid: false, reason: "Server signing secret is not configured." };
  }

  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSignature);
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return { valid: false, reason: "Invalid signature — this QR code has been tampered with." };
  }

  let payload: DonationTokenPayload;
  try {
    payload = JSON.parse(Buffer.from(payloadStr, "base64url").toString("utf8"));
  } catch {
    return { valid: false, reason: "Malformed token payload." };
  }

  if (Date.now() - payload.ts > FIFTEEN_MINUTES_MS) {
    return { valid: false, reason: "This QR code has expired." };
  }

  return { valid: true, payload };
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
