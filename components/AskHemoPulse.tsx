"use client";

import { useState, type FormEvent } from "react";
import { askHemoPulse, type RagAnswer } from "@/lib/ragActions";

export default function AskHemoPulse() {
  const [question, setQuestion] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<RagAnswer | null>(null);
  const [showSources, setShowSources] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!question.trim() || pending) return;
    setPending(true);
    setResult(null);
    try {
      const answer = await askHemoPulse(question);
      setResult(answer);
      setShowSources(false);
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="rounded-xl border border-cyan-200 bg-cyan-50/60 p-5 dark:border-cyan-900 dark:bg-cyan-950/20">
      <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
        Ask HemoPulse
      </h2>
      <p className="mb-3 text-xs text-zinc-500 dark:text-zinc-400">
        Grounded in real bank stock, donor, and request data — not a general
        chatbot.
      </p>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="e.g. Is there O- available near CityCare?"
          className="flex-1 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
        />
        <button
          type="submit"
          disabled={pending}
          className="whitespace-nowrap rounded-md bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-700 disabled:opacity-50"
        >
          {pending ? "Thinking…" : "Ask"}
        </button>
      </form>

      {result && (
        <div className="mt-4 rounded-md border border-cyan-200 bg-white p-3 text-sm text-zinc-800 dark:border-cyan-900 dark:bg-zinc-950 dark:text-zinc-200">
          <p>{result.answer}</p>

          {result.sources.length > 0 && (
            <div className="mt-3">
              <button
                type="button"
                onClick={() => setShowSources((s) => !s)}
                className="text-xs font-medium text-cyan-700 hover:underline dark:text-cyan-400"
              >
                {showSources ? "Hide sources" : `Show sources (${result.sources.length})`}
              </button>
              {showSources && (
                <ul className="mt-2 flex flex-col gap-1.5 border-t border-zinc-100 pt-2 dark:border-zinc-800">
                  {result.sources.map((s) => (
                    <li key={s.table} className="text-xs text-zinc-500 dark:text-zinc-400">
                      <span className="font-mono font-semibold text-zinc-700 dark:text-zinc-300">
                        {s.table}
                      </span>
                      : {s.summary}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
