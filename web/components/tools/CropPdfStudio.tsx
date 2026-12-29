"use client";

import React, { useState } from "react";
import type { CropOptions } from "./pdfStudioTypes";
import { unitToPt } from "./pdfStudioTypes";

interface Props {
  pageCount?: number;
  pageWidthPt?: number;
  pageHeightPt?: number;
  onChange: (opts: CropOptions) => void;
}

export default function CropPdfStudio({
  pageCount = 1,
  pageWidthPt = 595,
  pageHeightPt = 842,
  onChange,
}: Props) {
  const [unit, setUnit] = useState<"pt" | "mm" | "pct">("pt");
  const [scope, setScope] = useState<"all" | "selected">("all");
  const [selectedPage, setSelectedPage] = useState(1);
  const [top, setTop] = useState(18);
  const [bottom, setBottom] = useState(18);
  const [left, setLeft] = useState(18);
  const [right, setRight] = useState(18);

  function emit(next: Partial<{
    unit: "pt" | "mm" | "pct";
    scope: "all" | "selected";
    selectedPage: number;
    top: number;
    bottom: number;
    left: number;
    right: number;
  }>) {
    const u = next.unit ?? unit;
    const t = next.top ?? top;
    const b = next.bottom ?? bottom;
    const l = next.left ?? left;
    const r = next.right ?? right;
    const sc = next.scope ?? scope;
    const pg = next.selectedPage ?? selectedPage;

    onChange({
      scope: sc,
      pages: sc === "all" ? [] : [pg],
      unit: u,
      marginsPt: {
        left: unitToPt(l, u, pageWidthPt),
        bottom: unitToPt(b, u, pageHeightPt),
        right: unitToPt(r, u, pageWidthPt),
        top: unitToPt(t, u, pageHeightPt),
      },
    });
  }

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <label className="text-slate-700">
          Unit
          <select
            value={unit}
            onChange={(e) => {
              const u = e.target.value as "pt" | "mm" | "pct";
              setUnit(u);
              emit({ unit: u });
            }}
            className="ml-2 rounded border border-slate-300 px-2 py-1"
          >
            <option value="pt">Points (pt)</option>
            <option value="mm">Millimeters (mm)</option>
            <option value="pct">Percent (%)</option>
          </select>
        </label>
        <label className="text-slate-700">
          Apply to
          <select
            value={scope}
            onChange={(e) => {
              const sc = e.target.value as "all" | "selected";
              setScope(sc);
              emit({ scope: sc });
            }}
            className="ml-2 rounded border border-slate-300 px-2 py-1"
          >
            <option value="all">All pages</option>
            <option value="selected">Single page</option>
          </select>
        </label>
        {scope === "selected" && (
          <select
            value={selectedPage}
            onChange={(e) => {
              const p = Number(e.target.value);
              setSelectedPage(p);
              emit({ selectedPage: p });
            }}
            className="rounded border border-slate-300 px-2 py-1 text-xs"
          >
            {Array.from({ length: Math.max(1, pageCount) }, (_, i) => i + 1).map((p) => (
              <option key={p} value={p}>
                Page {p}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
        {[
          { label: "Top cut", val: top, set: setTop, key: "top" as const },
          { label: "Bottom cut", val: bottom, set: setBottom, key: "bottom" as const },
          { label: "Left cut", val: left, set: setLeft, key: "left" as const },
          { label: "Right cut", val: right, set: setRight, key: "right" as const },
        ].map(({ label, val, set, key }) => (
          <label key={key} className="font-medium text-slate-700">
            {label}
            <input
              type="number"
              min={0}
              step={unit === "pct" ? 1 : 2}
              value={val}
              onChange={(e) => {
                const v = Number(e.target.value);
                set(v);
                emit({ [key]: v });
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
        ))}
      </div>

      <div className="relative h-56 w-full rounded-lg border border-dashed border-slate-400 bg-slate-100 p-4">
        <div
          style={{
            marginTop: `${Math.min(35, top * 0.4)}%`,
            marginBottom: `${Math.min(35, bottom * 0.4)}%`,
            marginLeft: `${Math.min(35, left * 0.4)}%`,
            marginRight: `${Math.min(35, right * 0.4)}%`,
          }}
          className="flex h-full items-center justify-center rounded border-2 border-emerald-700 bg-white text-xs font-medium text-emerald-900"
        >
          Kept Page Area (Online Preview)
        </div>
      </div>
    </div>
  );
}