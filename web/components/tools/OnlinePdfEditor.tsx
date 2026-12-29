"use client";

import React, { useState } from "react";
import type { EditorOp } from "./pdfStudioTypes";

interface Props {
  pageCount?: number;
  onOperationsChange: (ops: EditorOp[]) => void;
}

export default function OnlinePdfEditor({ pageCount = 1, onOperationsChange }: Props) {
  const [ops, setOps] = useState<EditorOp[]>([]);
  const [tool, setTool] = useState<"text" | "whiteout" | "highlight">("text");
  const [page, setPage] = useState(1);
  const [textValue, setTextValue] = useState("");
  const [fontSize, setFontSize] = useState(14);

  function addOp(e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = (e.clientX - rect.left) / rect.width;
    const yPct = (e.clientY - rect.top) / rect.height;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    let nextOp: EditorOp;
    if (tool === "text") {
      if (!textValue.trim()) return;
      nextOp = { id, type: "text", page, xPct, yPct, text: textValue.trim(), fontSize, color: "#111827" };
    } else if (tool === "whiteout") {
      nextOp = { id, type: "whiteout", page, xPct, yPct, widthPct: 0.22, heightPct: 0.05 };
    } else {
      nextOp = { id, type: "highlight", page, xPct, yPct, widthPct: 0.26, heightPct: 0.04, color: "#FEF08A" };
    }

    const updated = [...ops, nextOp];
    setOps(updated);
    onOperationsChange(updated);
  }

  function undo() {
    const updated = ops.slice(0, -1);
    setOps(updated);
    onOperationsChange(updated);
  }

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {(["text", "whiteout", "highlight"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTool(t)}
            className={`rounded-lg px-3 py-1.5 font-medium capitalize ${
              tool === t ? "bg-emerald-800 text-white" : "bg-slate-100 text-slate-700"
            }`}
          >
            {t}
          </button>
        ))}
        <select
          value={page}
          onChange={(e) => setPage(Number(e.target.value))}
          className="rounded border border-slate-300 px-2 py-1.5"
        >
          {Array.from({ length: Math.max(1, pageCount) }, (_, i) => i + 1).map((p) => (
            <option key={p} value={p}>
              Page {p}
            </option>
          ))}
        </select>
        {tool === "text" && (
          <>
            <input
              type="text"
              value={textValue}
              onChange={(e) => setTextValue(e.target.value)}
              placeholder="Type text to place on PDF..."
              className="min-w-[200px] rounded border border-slate-300 px-2.5 py-1.5"
            />
            <input
              type="number"
              min={8}
              max={48}
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value) || 14)}
              className="w-16 rounded border border-slate-300 px-2 py-1.5"
            />
          </>
        )}
        <button
          type="button"
          onClick={undo}
          disabled={ops.length === 0}
          className="ml-auto rounded border border-slate-300 px-2.5 py-1.5 text-slate-700 disabled:opacity-40"
        >
          Undo ({ops.length})
        </button>
      </div>

      <div
        onClick={addOp}
        className="relative h-72 w-full cursor-crosshair overflow-hidden rounded-lg border border-slate-300 bg-slate-50"
      >
        {ops
          .filter((o) => o.page === page)
          .map((o) => {
            if (o.type === "text") {
              return (
                <span
                  key={o.id}
                  style={{ left: `${o.xPct * 100}%`, top: `${o.yPct * 100}%`, fontSize: `${o.fontSize}px`, color: o.color }}
                  className="pointer-events-none absolute -translate-y-1/2 font-medium"
                >
                  {o.text}
                </span>
              );
            }
            return (
              <div
                key={o.id}
                style={{
                  left: `${o.xPct * 100}%`,
                  top: `${o.yPct * 100}%`,
                  width: `${o.widthPct * 100}%`,
                  height: o.type === "stamp" ? "auto" : `${o.heightPct * 100}%`,
                  backgroundColor: o.type === "whiteout" ? "#FFFFFF" : o.type === "highlight" ? o.color : "transparent",
                  opacity: o.type === "highlight" ? 0.65 : 1,
                }}
                className="pointer-events-none absolute border border-slate-300"
              />
            );
          })}
      </div>
    </div>
  );
}