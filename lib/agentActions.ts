"use server";

import { runAgentGraph } from "@/lib/agentGraph";

export type { AgentRunResult } from "@/lib/agentGraph";

export async function runDonorEscalationAgent(requestId: number) {
  return runAgentGraph(requestId);
}
