"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export default function LoginPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    router.push("/dashboard");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-white via-red-50 to-white px-6 dark:from-zinc-950 dark:via-red-950/20 dark:to-zinc-950">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-2xl border border-cyan-200/50 bg-white/80 p-8 shadow-[0_0_30px_rgba(34,211,238,0.15)] backdrop-blur dark:border-cyan-900/50 dark:bg-zinc-900/80"
      >
        <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">
          Welcome to HemoPulse
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Sign in to continue.
        </p>

        <label className="mt-6 flex flex-col gap-1 text-sm">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">
            Name
          </span>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
          />
        </label>

        <label className="mt-4 flex flex-col gap-1 text-sm">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">
            Phone or email
          </span>
          <input
            type="text"
            required
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
          />
        </label>

        <button
          type="submit"
          className="mt-6 w-full rounded-md bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
        >
          Continue
        </button>
      </form>
    </div>
  );
}
