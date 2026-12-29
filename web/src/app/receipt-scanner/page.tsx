"use client";

import React, { useState } from "react";
import { exportJson } from "@/lib/smartDocs/exporters";

export default function ReceiptScannerPage() {
  const [fileName, setFileName] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [merchant, setMerchant] = useState("Not Detected");
  const [date, setDate] = useState("Not Detected");
  const [total, setTotal] = useState("Not Detected");
  const [category, setCategory] = useState("Meals & Travel");
  const [note, setNote] = useState<string | null>(null);

  function handleFile(file?: File) {
    if (!file) return;
    setFileName(file.name);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(file));
    const base = file.name.replace(/\.[^.]+$/, "");
    const dateMatch = base.match(/(\d{4}[-_]\d{2}[-_]\d{2})/);
    setDate(dateMatch ? dateMatch[1].replace(/_/g, "-") : "Not Detected");
    setNote("Receipt loaded locally. Verify merchant, date, and total before exporting.");
  }

  return (
    <main className="min-h-screen bg-[#0f0f11] text-white px-4 py-8 md:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#e11d48] font-semibold">
              Smart Documents · PDF work, made simple.
            </p>
            <h1 className="text-2xl md:text-3xl font-bold mt-1">Receipt Scanner</h1>
            <p className="text-sm text-zinc-400 mt-1">
              Browser-first receipt review with Not Detected defaults and structured JSON export.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              exportJson({ fileName, merchant, date, total, category }, "receipt-record.json")
            }
            className="px-3.5 py-2 rounded bg-zinc-800 hover:bg-zinc-700 text-sm"
          >
            Export JSON
          </button>
        </header>

        <section className="bg-zinc-900/80 border border-white/10 rounded-xl p-4 space-y-3">
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,.pdf"
            onChange={(e) => handleFile(e.target.files?.[0])}
            className="text-sm text-zinc-300"
          />
          {note && <p className="text-xs text-emerald-300">{note}</p>}
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-zinc-900/70 border border-white/10 rounded-xl p-4">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Receipt preview"
                className="w-full max-h-[420px] object-contain rounded-lg bg-zinc-950"
              />
            ) : (
              <div className="h-[260px] rounded-lg border border-dashed border-white/15 flex items-center justify-center text-sm text-zinc-500">
                Upload a receipt image or PDF to preview locally.
              </div>
            )}
          </div>

          <div className="bg-zinc-900/70 border border-white/10 rounded-xl p-4 space-y-3">
            <label className="block text-xs space-y-1">
              <span className="text-zinc-400">Merchant</span>
              <input
                value={merchant}
                onChange={(e) => setMerchant(e.target.value)}
                className="w-full rounded bg-zinc-950 border border-white/15 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs space-y-1">
              <span className="text-zinc-400">Date</span>
              <input
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded bg-zinc-950 border border-white/15 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs space-y-1">
              <span className="text-zinc-400">Total</span>
              <input
                value={total}
                onChange={(e) => setTotal(e.target.value)}
                className="w-full rounded bg-zinc-950 border border-white/15 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs space-y-1">
              <span className="text-zinc-400">Category</span>
              <input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded bg-zinc-950 border border-white/15 px-3 py-2 text-sm"
              />
            </label>
          </div>
        </div>
      </div>
    </main>
  );
}
