"use server";

import { GoogleGenerativeAI } from "@google/generative-ai";
import { supabase } from "@/lib/supabase";
import { BLOOD_TYPES, type BloodType } from "@/lib/types";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

const BLOOD_TYPE_PHRASES: Record<string, BloodType> = {
  "o negative": "O-",
  "o positive": "O+",
  "a negative": "A-",
  "a positive": "A+",
  "b negative": "B-",
  "b positive": "B+",
  "ab negative": "AB-",
  "ab positive": "AB+",
};

function matchBloodType(question: string): BloodType | null {
  const q = question.toLowerCase();
  for (const [phrase, type] of Object.entries(BLOOD_TYPE_PHRASES)) {
    if (q.includes(phrase)) return type;
  }
  for (const type of BLOOD_TYPES) {
    if (q.includes(type.toLowerCase())) return type;
  }
  return null;
}

export interface RagSource {
  table: string;
  summary: string;
}

export interface RagAnswer {
  answer: string;
  sources: RagSource[];
}

export async function askHemoPulse(question: string): Promise<RagAnswer> {
  const q = question.toLowerCase().trim();
  if (!q) return { answer: "Ask a question first.", sources: [] };

  const bloodType = matchBloodType(q);

  const { data: banksRaw } = await supabase
    .from("banks")
    .select("id, name, distance, confidence, blood_type, stock_count");
  const banks = banksRaw ?? [];

  const matchedBank = banks.find((b) => q.includes(b.name.toLowerCase()));

  const { data: donorsRaw } = await supabase
    .from("donors")
    .select("id, name, blood_type, reliability_score, consent")
    .eq("consent", true);
  const donors = donorsRaw ?? [];

  const { data: requestsRaw } = await supabase
    .from("requests")
    .select("*")
    .in("status", ["open", "verifying", "assigned"]);
  const requests = requestsRaw ?? [];

  const sources: RagSource[] = [];
  const contextParts: string[] = [];

  if (matchedBank) {
    const summary = `${matchedBank.name}: ${matchedBank.stock_count} unit(s) of ${matchedBank.blood_type}, confidence "${matchedBank.confidence}", ${matchedBank.distance}km away.`;
    contextParts.push(`Bank match: ${summary}`);
    sources.push({ table: "banks", summary });
  } else {
    const relevantBanks = bloodType
      ? banks.filter((b) => b.blood_type === bloodType)
      : banks;
    if (relevantBanks.length) {
      const summary = relevantBanks
        .map(
          (b) =>
            `${b.name}: ${b.stock_count}u ${b.blood_type} (${b.confidence}, ${b.distance}km)`,
        )
        .join("; ");
      contextParts.push(`Banks${bloodType ? ` (${bloodType})` : ""}: ${summary}`);
      sources.push({ table: "banks", summary });
    }
  }

  const relevantDonors = bloodType
    ? donors.filter((d) => d.blood_type === bloodType)
    : donors;
  if (relevantDonors.length) {
    const summary = `${relevantDonors.length} consenting donor(s)${bloodType ? ` for ${bloodType}` : ""}: ${relevantDonors
      .slice(0, 8)
      .map((d) => `${d.name} (${d.blood_type}, reliability ${d.reliability_score})`)
      .join("; ")}`;
    contextParts.push(`Donors: ${summary}`);
    sources.push({ table: "donors", summary });
  }

  const relevantRequests = bloodType
    ? requests.filter((r) => r.blood_type === bloodType)
    : requests;
  if (relevantRequests.length) {
    const summary = relevantRequests
      .map(
        (r) =>
          `${r.hospital_name} needs ${r.units_needed}x ${r.blood_type} (${r.urgency}, status: ${r.status})`,
      )
      .join("; ");
    contextParts.push(`Active requests: ${summary}`);
    sources.push({ table: "requests", summary });
  } else {
    contextParts.push("Active requests: none currently open.");
  }

  if (contextParts.length === 0) {
    contextParts.push(
      "No matching records were found in banks, donors, or requests for this query.",
    );
  }

  const prompt = `You are HemoPulse's assistant. Answer the user's question using ONLY the real data below — never invent numbers, names, or availability that isn't there. If the data doesn't answer the question, say so honestly.

Data:
${contextParts.join("\n")}

Question: ${question}

Answer in 2-4 concise sentences, plain language, no markdown.`;

  try {
    const result = await model.generateContent(prompt);
    return { answer: result.response.text().trim(), sources };
  } catch (err) {
    return {
      answer: `Couldn't reach Gemini just now (${
        err instanceof Error ? err.message.slice(0, 120) : "unknown error"
      }). Raw data found: ${contextParts.join(" | ")}`,
      sources,
    };
  }
}
