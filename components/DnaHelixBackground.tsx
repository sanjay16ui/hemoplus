"use client";

import { useEffect, useMemo, useRef, useState } from "react";

const HEIGHT = 2400;
const WIDTH = 240;
const CENTER = WIDTH / 2;
const AMPLITUDE = 70;
const WAVELENGTH = 90;
const STEP = 16;
const RUNG_GAP = 80;

function strandX(y: number, phase: number) {
  return CENTER + AMPLITUDE * Math.sin(y / WAVELENGTH + phase);
}

function buildStrand(phase: number) {
  const points: string[] = [];
  for (let y = 0; y <= HEIGHT; y += STEP) {
    const x = strandX(y, phase).toFixed(1);
    points.push(`${y === 0 ? "M" : "L"} ${x} ${y}`);
  }
  return points.join(" ");
}

export default function DnaHelixBackground() {
  const [offset, setOffset] = useState(0);
  const ticking = useRef(false);

  useEffect(() => {
    function onScroll() {
      if (ticking.current) return;
      ticking.current = true;
      requestAnimationFrame(() => {
        setOffset(window.scrollY);
        ticking.current = false;
      });
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const strandA = useMemo(() => buildStrand(0), []);
  const strandB = useMemo(() => buildStrand(Math.PI), []);

  const rungs = useMemo(() => {
    const list: { y: number; x1: number; x2: number }[] = [];
    for (let y = 40; y < HEIGHT; y += RUNG_GAP) {
      // Fixed precision avoids a server/client hydration mismatch: raw
      // floats from Math.sin can stringify with differing decimal length.
      list.push({
        y,
        x1: Number(strandX(y, 0).toFixed(2)),
        x2: Number(strandX(y, Math.PI).toFixed(2)),
      });
    }
    return list;
  }, []);

  const rotation = offset * 0.06;
  const parallax = offset * 0.35;

  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-gradient-to-b from-white via-red-50 to-white dark:from-zinc-950 dark:via-red-950/20 dark:to-zinc-950">
      <svg
        className="absolute left-1/2 top-0 h-[2400px] w-[240px]"
        style={{
          transform: `translate(-50%, -${parallax}px) rotate(${rotation}deg)`,
        }}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="xMidYMin slice"
      >
        <defs>
          <linearGradient id="strandGradientA" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#dc2626" />
            <stop offset="100%" stopColor="#22d3ee" />
          </linearGradient>
          <linearGradient id="strandGradientB" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#22d3ee" />
            <stop offset="100%" stopColor="#dc2626" />
          </linearGradient>
          <linearGradient id="rungGradient" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#dc2626" />
            <stop offset="100%" stopColor="#22d3ee" />
          </linearGradient>
          <filter id="dnaGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <g filter="url(#dnaGlow)">
          {rungs.map((r) => (
            <line
              key={r.y}
              x1={r.x1}
              y1={r.y}
              x2={r.x2}
              y2={r.y}
              stroke="url(#rungGradient)"
              strokeWidth={2}
              opacity={0.5}
            />
          ))}
          <path
            d={strandA}
            fill="none"
            stroke="url(#strandGradientA)"
            strokeWidth={3}
            strokeLinecap="round"
            opacity={0.85}
          />
          <path
            d={strandB}
            fill="none"
            stroke="url(#strandGradientB)"
            strokeWidth={3}
            strokeLinecap="round"
            opacity={0.85}
          />
        </g>
      </svg>
    </div>
  );
}
