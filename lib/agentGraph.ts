import { Annotation, StateGraph, START, END } from "@langchain/langgraph";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { supabase } from "@/lib/supabase";
import { haversineKm } from "@/lib/geo";
import { sendSOS } from "@/lib/actions";
import type { BloodType, Urgency } from "@/lib/types";

const OBSERVE_WAIT_MS = 4000;
const MAX_ITERATIONS = 3;

const model = new ChatGoogleGenerativeAI({
  model: "gemini-2.5-flash",
  apiKey: process.env.GEMINI_API_KEY,
  temperature: 0.3,
});

interface AgentDonor {
  id: number;
  name: string;
  reliability_score: number;
  distanceKm: number;
  notified: boolean;
}

const AgentState = Annotation.Root({
  requestId: Annotation<number>,
  bloodType: Annotation<BloodType>,
  unitsNeeded: Annotation<number>,
  urgency: Annotation<Urgency>,
  bankStockSummary: Annotation<string>,
  donors: Annotation<AgentDonor[]>,
  notifiedIds: Annotation<number[]>,
  pendingDonorIds: Annotation<number[]>,
  respondedDonorId: Annotation<number | null>,
  lastReasoning: Annotation<string>,
  iteration: Annotation<number>,
  narrative: Annotation<string[]>,
});

type AgentStateType = typeof AgentState.State;

async function logAgentEvent(
  requestId: number,
  type: string,
  message: string,
): Promise<void> {
  await supabase.from("events").insert({ request_id: requestId, type, message });
}

async function retrieveContext(
  state: AgentStateType,
): Promise<Partial<AgentStateType>> {
  const { data: request } = await supabase
    .from("requests")
    .select("*")
    .eq("id", state.requestId)
    .single();

  if (!request) {
    return { narrative: [...state.narrative, "Request not found."] };
  }

  const { data: donorRows } = await supabase
    .from("donors")
    .select("id, name, reliability_score, lat, lng")
    .eq("blood_type", request.blood_type)
    .eq("consent", true);

  const { data: stockRows } = await supabase
    .from("bank_stock")
    .select("units")
    .eq("blood_type", request.blood_type);

  const donors: AgentDonor[] = (donorRows ?? [])
    .map((d) => ({
      id: d.id,
      name: d.name,
      reliability_score: d.reliability_score,
      distanceKm: haversineKm(request.lat, request.lng, d.lat, d.lng),
      notified: state.notifiedIds.includes(d.id),
    }))
    .sort(
      (a, b) =>
        b.reliability_score - a.reliability_score || a.distanceKm - b.distanceKm,
    );

  const totalUnits = (stockRows ?? []).reduce((sum, r) => sum + r.units, 0);
  const bankStockSummary = `${totalUnits} total unit(s) of ${request.blood_type} reported across ${stockRows?.length ?? 0} bank(s).`;

  const message = `Agent retrieved ${donors.length} consenting ${request.blood_type} donor(s) and current stock context (${bankStockSummary}).`;
  await logAgentEvent(state.requestId, "agent_retrieve_context", message);

  return {
    bloodType: request.blood_type,
    unitsNeeded: request.units_needed,
    urgency: request.urgency,
    bankStockSummary,
    donors,
    narrative: [...state.narrative, message],
  };
}

function parseDecision(
  text: string,
  eligible: AgentDonor[],
): { donorIds: number[]; reasoning: string } {
  try {
    const match = text.match(/\{[\s\S]*\}/);
    const json = JSON.parse(match ? match[0] : text);
    const validIds = new Set(eligible.map((d) => d.id));
    const donorIds = (Array.isArray(json.donorIds) ? json.donorIds : []).filter(
      (id: unknown): id is number => typeof id === "number" && validIds.has(id),
    );
    if (donorIds.length > 0) {
      return { donorIds, reasoning: String(json.reasoning ?? "No reasoning provided.") };
    }
  } catch {
    // fall through to deterministic fallback below
  }
  const fallback = eligible[0];
  return {
    donorIds: fallback ? [fallback.id] : [],
    reasoning:
      "Fallback: selected the top-ranked remaining donor (agent response could not be parsed).",
  };
}

async function reasonAndDecide(
  state: AgentStateType,
): Promise<Partial<AgentStateType>> {
  const eligible = state.donors.filter((d) => !d.notified);

  if (eligible.length === 0) {
    const message = "No remaining eligible donors to notify.";
    await logAgentEvent(state.requestId, "agent_reasoning", message);
    return {
      lastReasoning: message,
      pendingDonorIds: [],
      narrative: [...state.narrative, message],
    };
  }

  const alreadyNotified = state.donors.filter((d) => d.notified);
  const donorList = eligible
    .map(
      (d) =>
        `- id=${d.id}, name=${d.name}, reliability=${d.reliability_score}, distance=${d.distanceKm.toFixed(1)}km`,
    )
    .join("\n");

  const prompt = `You are the Donor SOS escalation agent for HemoPulse, a blood emergency coordination system.

Request: ${state.unitsNeeded} unit(s) of ${state.bloodType} needed, urgency=${state.urgency}.
Blood bank stock context: ${state.bankStockSummary}
Already notified without response: ${alreadyNotified.map((d) => d.name).join(", ") || "none"}

Eligible consenting donors NOT yet notified (ranked by reliability):
${donorList}

Decide which donor(s) to notify right now.
Rules: for "standard" or "urgent" urgency, choose exactly 1 donor. For "critical" urgency, choose 2-3 donors to notify in parallel. Prefer higher reliability and shorter distance. Never pick a donor id that is not in the list above.

Respond with ONLY raw JSON, no markdown fences, matching this exact shape:
{"donorIds": [number, ...], "reasoning": "one or two sentence explanation"}`;

  let decision: { donorIds: number[]; reasoning: string };
  try {
    const response = await model.invoke(prompt);
    const text =
      typeof response.content === "string"
        ? response.content
        : JSON.stringify(response.content);
    decision = parseDecision(text, eligible);
  } catch (err) {
    const fallback = eligible[0];
    decision = {
      donorIds: fallback ? [fallback.id] : [],
      reasoning: `Fallback: Gemini call failed (${err instanceof Error ? err.message.slice(0, 120) : "unknown error"}) — selected top-ranked remaining donor.`,
    };
  }

  const message = `Agent reasoning: ${decision.reasoning}`;
  await logAgentEvent(state.requestId, "agent_reasoning", message);

  return {
    lastReasoning: decision.reasoning,
    pendingDonorIds: decision.donorIds,
    iteration: state.iteration + 1,
    narrative: [...state.narrative, message],
  };
}

async function act(state: AgentStateType): Promise<Partial<AgentStateType>> {
  const ids = state.pendingDonorIds;
  const names: string[] = [];

  for (const donorId of ids) {
    await sendSOS(state.requestId, donorId);
    const donor = state.donors.find((d) => d.id === donorId);
    if (donor) names.push(donor.name);
  }

  const message =
    names.length > 0
      ? `Agent selected ${names.join(" and ")} — ${state.lastReasoning}`
      : `Agent had no donor to notify — ${state.lastReasoning}`;
  await logAgentEvent(state.requestId, "agent_action", message);

  const updatedDonors = state.donors.map((d) =>
    ids.includes(d.id) ? { ...d, notified: true } : d,
  );

  return {
    donors: updatedDonors,
    notifiedIds: [...state.notifiedIds, ...ids],
    narrative: [...state.narrative, message],
  };
}

async function observe(state: AgentStateType): Promise<Partial<AgentStateType>> {
  await new Promise((resolve) => setTimeout(resolve, OBSERVE_WAIT_MS));

  const broadcasts =
    state.notifiedIds.length === 0
      ? []
      : (
          await supabase
            .from("sos_broadcasts")
            .select("donor_id, status")
            .eq("request_id", state.requestId)
            .in("donor_id", state.notifiedIds)
        ).data;

  const responded = (broadcasts ?? []).find((b) => b.status === "responded");

  if (responded) {
    const donor = state.donors.find((d) => d.id === responded.donor_id);
    const message = `${donor?.name ?? "A donor"} responded — escalation resolved.`;
    await logAgentEvent(state.requestId, "agent_observe", message);
    return {
      respondedDonorId: responded.donor_id,
      narrative: [...state.narrative, message],
    };
  }

  const message = `No response yet after ${OBSERVE_WAIT_MS / 1000}s.`;
  await logAgentEvent(state.requestId, "agent_observe", message);
  return { narrative: [...state.narrative, message] };
}

function routeAfterObserve(state: AgentStateType): "continue" | "end" {
  if (state.respondedDonorId !== null) return "end";
  const stillEligible = state.donors.some((d) => !d.notified);
  if (!stillEligible) return "end";
  if (state.iteration >= MAX_ITERATIONS) return "end";
  return "continue";
}

const graph = new StateGraph(AgentState)
  .addNode("retrieve_context", retrieveContext)
  .addNode("reason_and_decide", reasonAndDecide)
  .addNode("act", act)
  .addNode("observe", observe)
  .addEdge(START, "retrieve_context")
  .addEdge("retrieve_context", "reason_and_decide")
  .addEdge("reason_and_decide", "act")
  .addEdge("act", "observe")
  .addConditionalEdges("observe", routeAfterObserve, {
    continue: "reason_and_decide",
    end: END,
  })
  .compile();

export interface AgentRunResult {
  resolved: boolean;
  notifiedDonorNames: string[];
  reasoning: string;
  narrative: string[];
  iterations: number;
}

export async function runAgentGraph(requestId: number): Promise<AgentRunResult> {
  const finalState = await graph.invoke({
    requestId,
    notifiedIds: [],
    pendingDonorIds: [],
    respondedDonorId: null,
    lastReasoning: "",
    iteration: 0,
    narrative: [],
    donors: [],
    bankStockSummary: "",
  });

  const notifiedDonorNames = finalState.donors
    .filter((d) => finalState.notifiedIds.includes(d.id))
    .map((d) => d.name);

  return {
    resolved: finalState.respondedDonorId !== null,
    notifiedDonorNames,
    reasoning: finalState.lastReasoning,
    narrative: finalState.narrative,
    iterations: finalState.iteration,
  };
}
