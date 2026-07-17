\# HemoPulse — Final Frozen Proposal



\## Project Name

HemoPulse



\## Tagline

Verified blood availability, coordinated response — not just another map.



\## Problem Statement

A crowd-sourced map showing real-time blood availability across nearby blood banks/hospitals, with an SOS broadcast feature for rare blood types.



\## Our Solution

HemoPulse verifies availability before anyone acts on it, escalates to a private donor SOS only when verification fails, flags likely shortages ahead of time using a lightweight trend indicator, and — when multiple emergencies overlap — uses the Hungarian algorithm (optimal assignment) to assign hospitals, banks, and donors more effectively than solving each emergency in isolation.



\## Requirement Mapping

| Original Requirement | Feature | Status |

|---|---|---|

| Crowd-sourced map | Blood Radar screen + crowd-report layer | Done |

| Nearby blood banks | Ranked bank cards by distance | Done |

| Real-time availability | Verification Engine + freshness labels | Done |

| SOS broadcast | Consent-based donor SOS | Done |

| Emergency workflow | Full request → verify → assign → escalate → log pipeline | Done |



\## System Architecture

Blood Request

→ Blood Radar (map/list, confidence-labeled bank cards, crowd-report input)

→ Verification Engine (bank confirm/decline, timeout-based)

→ Conflict Detection (2+ active requests competing for overlapping banks?)

→ Assignment Engine — Hungarian Algorithm (single or multiple requests)

→ Donor SOS (consent-based, reliability-scored, private)

→ Incident Timeline (full event log)



\## AI Workflow

\- \*\*Verification Engine\*\*: confirms stock before anyone acts on it. Input: top-ranked bank + request. Output: confirmed/not confirmed within timeout.

\- \*\*Donor Reliability Scoring\*\*: ranks donors by past response speed. Input: donor history (simulated). Output: ranked donor list for SOS.

\- \*\*Forecast Engine\*\*: rule-based trend flag (not ML — no real dataset available). Input: simulated stock-update frequency. Output: "trending low" flag.

\- \*\*Assignment Engine\*\*: Hungarian algorithm (via `munkres-js`) solves optimal assignment of N requests to M banks, minimizing total weighted cost (distance + confidence + urgency). Runs for both single and multiple simultaneous requests — guaranteed optimal, not heuristic.



\## Why Hungarian Algorithm (not quantum)

\- It is the established, guaranteed-optimal classical algorithm for assignment problems of this exact shape (N requests, M banks).

\- Zero setup risk, runs instantly client-side, no external dependency or queue-time risk during a live demo.

\- More honest and defensible to judges than an unproven toy-scale QAOA run: "guaranteed optimal" beats "might be faster later."



\## MVP (10-Hour Scope)

1\. Blood Radar — request form + ranked bank cards + crowd-report input

2\. Verification Engine — simulated bank-staff confirm/decline screen

3\. Conflict Detection — explicit check step before assignment

4\. Assignment Engine — Hungarian algorithm via munkres-js

5\. Donor SOS — consent-based, reliability-scored, private

6\. Forecast Engine — rule-based trend flag

7\. Incident Timeline — full event log, main demo screen



\## Tech Stack

\- Next.js + TypeScript + Tailwind — frontend

\- Supabase — data (requests, banks, donors, events tables)

\- munkres-js — Hungarian algorithm assignment

\- Server-side TypeScript rules — deterministic verification/escalation logic

\- LLM (existing provider) — plain-language summaries only, never triggers SOS decisions



\## Demo Flow

1\. Hospital A requests 2 units O-, critical. Hospital B requests 3 units O-, critical, shortly after.

2\. Verification requests sent to top-ranked banks for each.

3\. One bank confirms; the other times out.

4\. Forecast already shows "O- trending low."

5\. Conflict Detection flags overlapping requests.

6\. Assignment Engine runs Hungarian algorithm, shows optimal assignment.

7\. Donor SOS fires for the unconfirmed request; a donor responds.

8\. Incident Timeline shows full event log.



\## Judge Defense — Key Answers

\- \*\*Why not quantum?\*\* Hungarian algorithm is guaranteed-optimal for this exact problem shape, zero live-demo risk, and equally valid as a multi-request coordination story.

\- \*\*Why is this better than e-RaktKosh?\*\* Adds verification, escalation, and multi-request coordination — e-RaktKosh only shows reported stock.

\- \*\*Why use AI?\*\* Only where it adds real value — forecasting trend flag and reliability scoring; the SOS decision itself is deterministic, not AI-judged.



\## Limitations

\- Simulated/demo data, not connected to real hospital/bank systems yet

\- Forecast Engine is rule-based, not validated ML

\- Requires real blood banks to participate in verification for production use



\## Future Scope

\- Real bank API integration

\- Trained ML forecasting model once real data exists

\- Extend the verified-escalation + optimal-assignment pattern to other scarce medical resources

