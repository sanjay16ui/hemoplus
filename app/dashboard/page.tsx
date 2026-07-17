import Link from "next/link";
import Dashboard from "@/components/Dashboard";
import DashboardBackgroundVideo from "@/components/DashboardBackgroundVideo";
import PulseOrbLazy from "@/components/PulseOrbLazy";

export default function DashboardPage() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-6 py-10">
      <DashboardBackgroundVideo />
      <header className="flex items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">
            HemoPulse
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Verified blood availability, coordinated response — not just
            another map.
          </p>
          <Link
            href="/bank"
            className="mt-1 text-xs font-medium text-cyan-700 hover:underline dark:text-cyan-400"
          >
            Bank Portal — confirm a donation →
          </Link>
        </div>
        <PulseOrbLazy />
      </header>

      <Dashboard />
    </div>
  );
}
