"use client";

import { useMemo, useState } from "react";
import { Archive, CheckCircle2, FileWarning, FolderPlus } from "lucide-react";
import {
  evaluatePacketSlots,
  exportPacketZip,
  type PacketSlotRule,
} from "@/lib/packetBuilder";

const DEFAULT_SLOTS: PacketSlotRule[] = [
  { id: "photo", label: "Photo / ID", maxKb: 100, file: null },
  { id: "sig", label: "Signature", maxKb: 50, file: null },
  { id: "doc", label: "Certificate / PDF", maxKb: 500, file: null },
];

export function PacketBuilderCard() {
  const [packetTitle, setPacketTitle] = useState("Portal Submission Packet");
  const [slots, setSlots] = useState<PacketSlotRule[]>(DEFAULT_SLOTS);
  const [includeCover, setIncludeCover] = useState(true);
  const [busy, setBusy] = useState(false);

  const evaluations = useMemo(() => evaluatePacketSlots(slots), [slots]);

  const setSlotFile = (id: string, file: File | null) => {
    setSlots((prev) => prev.map((s) => (s.id === id ? { ...s, file } : s)));
  };

  const addCustomSlot = () => {
    const idx = slots.length + 1;
    setSlots((prev) => [
      ...prev,
      { id: `extra-${idx}`, label: `Attachment ${idx}`, maxKb: 300, file: null },
    ]);
  };

  const handleExport = async () => {
    setBusy(true);
    try {
      const blob = await exportPacketZip(packetTitle, slots, includeCover);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${packetTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "packet"}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-2xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Archive className="h-4 w-4 text-red-600" />
          <span className="text-xs font-bold text-zinc-950">Submission Packet Builder</span>
        </div>
        <button
          type="button"
          onClick={addCustomSlot}
          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-100"
        >
          <FolderPlus className="h-3 w-3" />
          <span>Add Slot</span>
        </button>
      </div>

      <input
        type="text"
        value={packetTitle}
        onChange={(e) => setPacketTitle(e.target.value)}
        placeholder="Packet title (e.g. Exam Form 2026)"
        className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-900 focus:border-red-400 focus:outline-none"
      />

      <div className="space-y-2">
        {slots.map((slot, i) => {
          const ev = evaluations[i];
          return (
            <div
              key={slot.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-zinc-200/80 bg-zinc-50/60 p-2.5 text-xs"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 font-semibold text-zinc-900">
                  {ev.ok ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <FileWarning className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                  )}
                  <span>{slot.label}</span>
                  <span className="font-mono text-[10px] text-zinc-500">≤ {slot.maxKb} KB</span>
                </div>
                <div className="mt-0.5 text-[11px] text-zinc-500 truncate">
                  {ev.fileName ? `${ev.fileName} (${ev.sizeKb.toFixed(1)} KB · ${ev.reason})` : ev.reason}
                </div>
              </div>

              <input
                type="file"
                accept=".pdf,image/*"
                onChange={(e) => setSlotFile(slot.id, e.target.files?.[0] ?? null)}
                className="text-[11px] text-zinc-600 file:mr-2 file:rounded-lg file:border file:border-zinc-200 file:bg-white file:px-2.5 file:py-1 file:text-[11px] file:font-semibold file:text-zinc-800"
              />
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <label className="inline-flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
          <input
            type="checkbox"
            checked={includeCover}
            onChange={(e) => setIncludeCover(e.target.checked)}
            className="rounded border-zinc-300 text-red-600 focus:ring-red-500"
          />
          <span>Include PDF index cover sheet</span>
        </label>

        <button
          type="button"
          disabled={busy || slots.every((s) => !s.file)}
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 transition"
        >
          <Archive className="h-3.5 w-3.5" />
          <span>{busy ? "Bundling..." : "Download Packet ZIP"}</span>
        </button>
      </div>
    </div>
  );
}