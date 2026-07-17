import { spawn } from "child_process";
import path from "path";
import type { BloodType, Urgency } from "@/lib/types";

const PYTHON_PATH = path.join(process.cwd(), "ml", "venv", "Scripts", "python.exe");
const SCRIPT_PATH = path.join(process.cwd(), "ml", "predict.py");
const TIMEOUT_MS = 5000;

// Approximate US population blood-type distribution (commonly cited blood
// bank figures). Rarity = 1 - population share, so rarer types score
// closer to 1. This is a reasonable domain-knowledge stand-in for a
// feature the model expects but this app has no real donor-registry
// statistics for.
const BLOOD_TYPE_RARITY: Record<BloodType, number> = {
  "O+": 1 - 0.374,
  "A+": 1 - 0.357,
  "B+": 1 - 0.085,
  "AB+": 1 - 0.034,
  "O-": 1 - 0.066,
  "A-": 1 - 0.063,
  "B-": 1 - 0.015,
  "AB-": 1 - 0.006,
};

export interface DonorMlInput {
  donor_id: number;
  reliability_score: number;
  distanceKm: number;
  bloodType: BloodType;
  urgency: Urgency;
}

function buildFeatures(donor: DonorMlInput) {
  const now = new Date();
  return {
    donor_id: donor.donor_id,
    reliability_score: donor.reliability_score,
    distance_km: donor.distanceKm,
    hour: now.getHours(),
    // Derived proxies: this app doesn't track real per-donor historical
    // response/decline counts, so we approximate them from
    // reliability_score — which SPEC.md itself describes as based on
    // "past response speed" (simulated). Not raw tracked history.
    past_responses: Math.round(donor.reliability_score / 10),
    past_declines: Math.round((100 - donor.reliability_score) / 20),
    blood_type_rarity: BLOOD_TYPE_RARITY[donor.bloodType],
    day_of_week: now.getDay(),
    urgency_standard: donor.urgency === "standard" ? 1 : 0,
    urgency_urgent: donor.urgency === "urgent" ? 1 : 0,
  };
}

/**
 * Scores donors with the trained XGBoost model via a child Python process.
 * Returns null (never throws) on any failure — timeout, missing venv,
 * model load error, malformed output — so callers can fall back to
 * reliability-score ranking without breaking the SOS flow.
 */
export async function predictDonorLikelihoods(
  donors: DonorMlInput[],
): Promise<Map<number, number> | null> {
  if (donors.length === 0) return new Map();

  const input = donors.map(buildFeatures);

  return new Promise((resolve) => {
    let settled = false;
    const finish = (value: Map<number, number> | null) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    let child;
    try {
      child = spawn(PYTHON_PATH, [SCRIPT_PATH]);
    } catch (err) {
      console.warn(
        `[ML donor ranking] falling back to reliability score: could not spawn python — ${
          err instanceof Error ? err.message : "unknown error"
        }`,
      );
      finish(null);
      return;
    }

    const timer = setTimeout(() => {
      child.kill();
      console.warn(
        "[ML donor ranking] falling back to reliability score: prediction timed out",
      );
      finish(null);
    }, TIMEOUT_MS);

    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));

    child.on("error", (err) => {
      clearTimeout(timer);
      console.warn(
        `[ML donor ranking] falling back to reliability score: spawn error — ${err.message}`,
      );
      finish(null);
    });

    child.on("close", (code) => {
      clearTimeout(timer);

      if (code !== 0) {
        console.warn(
          `[ML donor ranking] falling back to reliability score: python exited with code ${code} — ${stderr.slice(0, 300)}`,
        );
        finish(null);
        return;
      }

      try {
        const parsed = JSON.parse(stdout);
        if (!Array.isArray(parsed)) throw new Error("unexpected output shape");
        const map = new Map<number, number>();
        for (const row of parsed) {
          if (typeof row.donor_id === "number" && typeof row.likelihood === "number") {
            map.set(row.donor_id, row.likelihood);
          }
        }
        finish(map);
      } catch (err) {
        console.warn(
          `[ML donor ranking] falling back to reliability score: could not parse output — ${
            err instanceof Error ? err.message : "unknown error"
          }`,
        );
        finish(null);
      }
    });

    child.stdin.write(JSON.stringify(input));
    child.stdin.end();
  });
}
