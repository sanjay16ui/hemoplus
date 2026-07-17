"use client";

import Link from "next/link";
import DnaHelixBackground from "@/components/DnaHelixBackground";
import LandingBackgroundVideo from "@/components/LandingBackgroundVideo";

const STEPS = [
  {
    title: "Request",
    desc: "Submit a blood request with type, urgency, and location.",
  },
  {
    title: "Verify",
    desc: "Nearby banks confirm real stock before anyone acts on it.",
  },
  {
    title: "Coordinate",
    desc: "Conflicts resolve via optimal assignment; donors escalate if needed.",
  },
];

export default function WelcomePage() {
  return (
    <div className="relative">
      <LandingBackgroundVideo />
      <DnaHelixBackground />

      <main className="relative z-10">
        <section className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
          <h1 className="max-w-2xl text-4xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-6xl">
            HemoPulse
          </h1>
          <p className="mt-4 max-w-xl text-lg text-zinc-600 dark:text-zinc-300">
            Verified blood availability, coordinated response.
          </p>
          <div className="mt-16 animate-bounce text-sm text-zinc-400">
            Scroll to explore ↓
          </div>
        </section>

        <section className="flex min-h-screen flex-col items-center justify-center gap-10 px-6">
          <h2 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50 sm:text-3xl">
            How it works
          </h2>
          <div className="grid max-w-4xl gap-6 sm:grid-cols-3">
            {STEPS.map((step, i) => (
              <div
                key={step.title}
                className="rounded-xl border border-cyan-200/50 bg-white/70 p-6 text-center shadow-[0_0_20px_rgba(34,211,238,0.15)] backdrop-blur dark:border-cyan-900/50 dark:bg-zinc-900/70"
              >
                <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-red-600 font-bold text-white">
                  {i + 1}
                </div>
                <h3 className="font-semibold text-zinc-900 dark:text-zinc-50">
                  {step.title}
                </h3>
                <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
          <h2 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50 sm:text-3xl">
            Ready when you are.
          </h2>
          <Link
            href="/login"
            className="rounded-full bg-red-600 px-8 py-3 font-semibold text-white shadow-[0_0_30px_rgba(34,211,238,0.4)] transition hover:bg-red-700"
          >
            Get Started
          </Link>
        </section>
      </main>
    </div>
  );
}
