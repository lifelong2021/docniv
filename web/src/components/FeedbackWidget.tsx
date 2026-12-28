"use client";

import { useState } from "react";

export default function FeedbackWidget({ activeTool }: { activeTool?: string }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);

  function submitFeedback(e: React.FormEvent) {
    e.preventDefault();
    if (!note.trim()) return;
    try {
      const existing = JSON.parse(localStorage.getItem("docnivo_feedback") || "[]");
      existing.unshift({
        tool: activeTool || "general",
        note: note.trim().slice(0, 500),
        at: new Date().toISOString(),
      });
      localStorage.setItem("docnivo_feedback", JSON.stringify(existing.slice(0, 50)));
    } catch {}
    setSent(true);
    setNote("");
    setTimeout(() => {
      setSent(false);
      setOpen(false);
    }, 1500);
  }

  return (
    <div className="relative pointer-events-auto self-end">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-full border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 shadow-sm hover:bg-zinc-50"
        >
          Report Issue
        </button>
      ) : (
        <form
          onSubmit={submitFeedback}
          className="w-72 rounded-xl border border-zinc-200 bg-white p-3.5 shadow-lg"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-zinc-900">
              Feedback {activeTool ? `(${activeTool})` : ""}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs text-zinc-500 hover:text-zinc-800"
            >
              Close
            </button>
          </div>
          {sent ? (
            <p className="text-xs text-emerald-700 py-3">Saved locally. Thanks for flagging it.</p>
          ) : (
            <>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Which conversion failed or felt slow?"
                className="w-full rounded-lg border border-zinc-200 p-2 text-xs text-zinc-800 focus:outline-none focus:ring-1 focus:ring-red-500"
              />
              <button
                type="submit"
                className="mt-2 w-full rounded-lg bg-red-600 py-1.5 text-xs font-medium text-white hover:bg-red-700"
              >
                Send Feedback
              </button>
            </>
          )}
        </form>
      )}
    </div>
  );
}