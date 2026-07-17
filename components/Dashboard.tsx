"use client";

import { useCallback, useState } from "react";
import AskHemoPulse from "@/components/AskHemoPulse";
import BloodRadar from "@/components/BloodRadar";
import CityHealthDashboard from "@/components/CityHealthDashboard";
import DonorSOSPanel from "@/components/DonorSOSPanel";
import IncidentTimeline from "@/components/IncidentTimeline";
import OpsPanel from "@/components/OpsPanel";
import VerificationPanel from "@/components/VerificationPanel";
import type { BloodRequest } from "@/lib/types";

export default function Dashboard() {
  const [activeRequest, setActiveRequest] = useState<BloodRequest | null>(
    null,
  );
  const [refreshKey, setRefreshKey] = useState(0);

  const bump = useCallback(() => setRefreshKey((k) => k + 1), []);

  return (
    <div className="flex flex-col gap-6">
      <BloodRadar
        onVerificationRequested={bump}
        onRequestActive={setActiveRequest}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <VerificationPanel refreshKey={refreshKey} />
        <DonorSOSPanel activeRequest={activeRequest} onChanged={bump} />
      </div>

      <OpsPanel activeRequest={activeRequest} onChanged={bump} />

      <CityHealthDashboard refreshKey={refreshKey} />

      <AskHemoPulse />

      <IncidentTimeline refreshKey={refreshKey} />
    </div>
  );
}
