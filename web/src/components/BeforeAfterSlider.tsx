"use client";

import { useState } from "react";

interface BeforeAfterSliderProps {
  beforeSrc: string;
  afterSrc: string;
  beforeSizeLabel: string;
  afterSizeLabel: string;
  savingsPercent?: number;
}

export function BeforeAfterSlider({
  beforeSrc,
  afterSrc,
  beforeSizeLabel,
  afterSizeLabel,
  savingsPercent,
}: BeforeAfterSliderProps) {
  const [pos, setPos] = useState(50);

  return (
    <div className="space-y-2.5 rounded-2xl border border-zinc-200 bg-white p-3 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-zinc-900">Before / After Quality Check</span>
        <div className="flex items-center gap-2 font-mono text-[11px]">
          <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-zinc-700">Original: {beforeSizeLabel}</span>
          <span className="rounded-md bg-red-50 px-2 py-0.5 text-red-700">Compressed: {afterSizeLabel}</span>
          {typeof savingsPercent === "number" && (
            <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
              -{Math.max(0, Math.round(savingsPercent))}%
            </span>
          )}
        </div>
      </div>

      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100 select-none">
        <img
          src={afterSrc}
          alt="Compressed preview"
          className="absolute inset-0 h-full w-full object-contain pointer-events-none"
        />
        <div
          className="absolute inset-y-0 left-0 overflow-hidden"
          style={{ width: `${pos}%` }}
        >
          <img
            src={beforeSrc}
            alt="Original preview"
            className="h-full w-full max-w-none object-contain pointer-events-none"
            style={{ width: "100cqw" }}
          />
        </div>

        <div
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-red-600 shadow"
          style={{ left: `${pos}%` }}
        >
          <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-red-200 bg-white px-2 py-1 text-[10px] font-bold text-red-600 shadow">
            ⇆
          </div>
        </div>

        <input
          type="range"
          min={0}
          max={100}
          value={pos}
          onChange={(e) => setPos(Number(e.target.value))}
          aria-label="Compare original and compressed PDF preview"
          className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
        />
      </div>
    </div>
  );
}