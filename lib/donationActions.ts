"use server";

import { headers } from "next/headers";
import QRCode from "qrcode";
import { supabase } from "@/lib/supabase";
import {
  generateDonationToken,
  hashToken,
  verifyDonationToken,
} from "@/lib/qrToken";
import type { BloodType } from "@/lib/types";

async function logDonationEvent(message: string): Promise<void> {
  await supabase
    .from("events")
    .insert({ request_id: null, type: "donation_confirmed", message });
}

export interface DonationQR {
  token: string;
  confirmUrl: string;
  qrDataUrl: string;
  expiresInMinutes: number;
}

export async function generateDonationQR(
  bankId: number,
  bloodType: BloodType,
  units: number,
): Promise<DonationQR> {
  const token = generateDonationToken({
    bank_id: bankId,
    blood_type: bloodType,
    units,
    ts: Date.now(),
  });

  const headerList = await headers();
  const host = headerList.get("host") ?? "localhost:3000";
  const protocol = host.startsWith("localhost") ? "http" : "https";
  const confirmUrl = `${protocol}://${host}/donation/confirm?token=${encodeURIComponent(token)}`;

  const qrDataUrl = await QRCode.toDataURL(confirmUrl, { margin: 1, width: 240 });

  return { token, confirmUrl, qrDataUrl, expiresInMinutes: 15 };
}

export interface DonationConfirmResult {
  ok: boolean;
  message: string;
  bankName?: string;
  bloodType?: string;
  units?: number;
  newTotal?: number;
}

export async function confirmDonationToken(
  token: string,
): Promise<DonationConfirmResult> {
  const verified = verifyDonationToken(token);
  if (!verified.valid) {
    return { ok: false, message: verified.reason };
  }

  const tokenHash = hashToken(token);

  const { data: existing } = await supabase
    .from("used_tokens")
    .select("token_hash")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (existing) {
    return { ok: false, message: "This QR code has already been used." };
  }

  const { bank_id, blood_type, units } = verified.payload;

  const { data: bank } = await supabase
    .from("banks")
    .select("id, name")
    .eq("id", bank_id)
    .single();

  if (!bank) {
    return { ok: false, message: "Unknown bank for this token." };
  }

  const { data: latestStockRow } = await supabase
    .from("bank_stock")
    .select("units")
    .eq("bank_id", bank_id)
    .eq("blood_type", blood_type)
    .order("reported_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const newTotal = (latestStockRow?.units ?? 0) + units;

  const { error: insertTokenError } = await supabase
    .from("used_tokens")
    .insert({ token_hash: tokenHash });

  if (insertTokenError) {
    return { ok: false, message: "This QR code has already been used." };
  }

  await supabase.from("bank_stock").insert({
    bank_id,
    blood_type,
    units: newTotal,
    source: "bank",
  });

  await supabase.from("banks").update({ confidence: "verified" }).eq("id", bank_id);

  await logDonationEvent(
    `${bank.name} confirmed donation — ${blood_type} +${units} unit(s) — stock verified (now ${newTotal} unit(s)).`,
  );

  return {
    ok: true,
    message: "Thank you — donation confirmed, stock updated.",
    bankName: bank.name,
    bloodType: blood_type,
    units,
    newTotal,
  };
}
