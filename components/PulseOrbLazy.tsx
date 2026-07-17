"use client";

import dynamic from "next/dynamic";

const PulseOrb = dynamic(() => import("@/components/PulseOrb"), {
  ssr: false,
});

export default function PulseOrbLazy({ size = 96 }: { size?: number }) {
  return <PulseOrb size={size} />;
}
