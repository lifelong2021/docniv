"use client";

import React, { useRef, useState } from "react";
import type { SignOptions } from "./pdfStudioTypes";
import { clamp01 } from "./pdfStudioTypes";

interface Props {
  pageCount?: number;
  onChange: (opts: SignOptions) => void;
}

export default function SignPdfStudio({ pageCount = 1, onChange }: Props) {
  const today = new Date().toISOString().slice(0, 10);
  const padRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  const [mode, setMode] = useState<"type" | "draw" | "upload">("type");
  const [signerName, setSignerName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [date, setDate] = useState(today);
  const [includeDate, setIncludeDate] = useState(true);
  const [page, setPage] = useState(1);
  const [xPct, setXPct] = useState(0.58);
  const [yPct, setYPct] = useState(0.78);
  const [widthPct, setWidthPct] = useState(0.32);
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | undefined>(undefined);

  function emit(next: Partial<{
    signerName: string;
    companyName: string;
    date: string;
    includeDate: boolean;
    page: number;
    xPct: number;
    yPct: number;
    widthPct: number;
    signatureDataUrl?: string;
  }>) {
    const payload: SignOptions = {
      signerName: next.signerName ?? signerName,
      companyName: next.companyName ?? companyName,
      date: next.date ?? date,
      includeDate: next.includeDate ?? includeDate,
      page: next.page ?? page,
      xPct: clamp01(next.xPct ?? xPct),
      yPct: clamp01(next.yPct ?? yPct),
      widthPct: Math.max(0.12, Math.min(0.8, next.widthPct ?? widthPct)),
      signatureDataUrl: "signatureDataUrl" in next ? next.signatureDataUrl : signatureDataUrl,
    };
    onChange(payload);
  }

  function startDraw(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = padRef.current;
    if (!canvas) return;
    drawingRef.current = true;
    canvas.setPointerCapture(e.pointerId);
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
  }

  function moveDraw(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || !padRef.current) return;
    const rect = padRef.current.getBoundingClientRect();
    const ctx = padRef.current.getContext("2d");
    if (!ctx) return;
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  }

  function endDraw() {
    if (!drawingRef.current || !padRef.current) return;
    drawingRef.current = false;
    const dataUrl = padRef.current.toDataURL("image/png");
    setSignatureDataUrl(dataUrl);
    emit({ signatureDataUrl: dataUrl });
  }

  function clearPad() {
    const canvas = padRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    setSignatureDataUrl(undefined);
    emit({ signatureDataUrl: undefined });
  }

  function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = typeof reader.result === "string" ? reader.result : undefined;
      setSignatureDataUrl(url);
      emit({ signatureDataUrl: url });
    };
    reader.readAsDataURL(file);
  }

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-xs font-medium text-slate-700">
          Signer Name
          <input
            type="text"
            value={signerName}
            placeholder="e.g. Dr. A. Patel"
            onChange={(e) => {
              setSignerName(e.target.value);
              emit({ signerName: e.target.value });
            }}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </label>
        <label className="text-xs font-medium text-slate-700">
          Company / Organization
          <input
            type="text"
            value={companyName}
            placeholder="e.g. Lifelong Clinical Laboratory"
            onChange={(e) => {
              setCompanyName(e.target.value);
              emit({ companyName: e.target.value });
            }}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </label>
        <label className="text-xs font-medium text-slate-700">
          Date
          <input
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              emit({ date: e.target.value });
            }}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs">
        <div className="inline-flex rounded-lg border border-slate-200 p-0.5">
          {(["type", "draw", "upload"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setMode(tab)}
              className={`rounded-md px-3 py-1 font-medium capitalize ${
                mode === tab ? "bg-slate-900 text-white" : "text-slate-600"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
        <label className="inline-flex items-center gap-1.5 text-slate-700">
          <input
            type="checkbox"
            checked={includeDate}
            onChange={(e) => {
              setIncludeDate(e.target.checked);
              emit({ includeDate: e.target.checked });
            }}
          />
          Include date
        </label>
        <label className="inline-flex items-center gap-1.5 text-slate-700">
          Page
          <select
            value={page}
            onChange={(e) => {
              const p = Number(e.target.value);
              setPage(p);
              emit({ page: p });
            }}
            className="rounded border border-slate-300 px-2 py-1"
          >
            {Array.from({ length: Math.max(1, pageCount) }, (_, i) => i + 1).map((p) => (
              <option key={p} value={p}>
                Page {p}
              </option>
            ))}
          </select>
        </label>
      </div>

      {mode === "draw" && (
        <div className="space-y-2">
          <canvas
            ref={padRef}
            width={420}
            height={110}
            onPointerDown={startDraw}
            onPointerMove={moveDraw}
            onPointerUp={endDraw}
            className="w-full max-w-md touch-none rounded-lg border border-dashed border-slate-400 bg-slate-50"
          />
          <button
            type="button"
            onClick={clearPad}
            className="rounded border border-slate-300 px-2.5 py-1 text-xs text-slate-700"
          >
            Clear signature pad
          </button>
        </div>
      )}

      {mode === "upload" && (
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleUpload}
          className="block text-xs text-slate-600"
        />
      )}

      <div className="grid gap-3 sm:grid-cols-3 text-xs text-slate-700">
        <label>
          Horizontal ({Math.round(xPct * 100)}%)
          <input
            type="range"
            min={0}
            max={0.75}
            step={0.01}
            value={xPct}
            onChange={(e) => {
              const v = Number(e.target.value);
              setXPct(v);
              emit({ xPct: v });
            }}
            className="w-full"
          />
        </label>
        <label>
          Vertical ({Math.round(yPct * 100)}%)
          <input
            type="range"
            min={0}
            max={0.85}
            step={0.01}
            value={yPct}
            onChange={(e) => {
              const v = Number(e.target.value);
              setYPct(v);
              emit({ yPct: v });
            }}
            className="w-full"
          />
        </label>
        <label>
          Width ({Math.round(widthPct * 100)}%)
          <input
            type="range"
            min={0.15}
            max={0.65}
            step={0.01}
            value={widthPct}
            onChange={(e) => {
              const v = Number(e.target.value);
              setWidthPct(v);
              emit({ widthPct: v });
            }}
            className="w-full"
          />
        </label>
      </div>

      <div className="relative h-56 w-full overflow-hidden rounded-lg border border-slate-300 bg-slate-100">
        <div
          style={{
            left: `${xPct * 100}%`,
            top: `${yPct * 100}%`,
            width: `${widthPct * 100}%`,
          }}
          className="absolute rounded border border-emerald-700 bg-white/95 p-2 shadow-sm"
        >
          {signatureDataUrl ? (
            <img src={signatureDataUrl} alt="Signature preview" className="max-h-12 object-contain" />
          ) : (
            <div className="font-serif italic text-base text-slate-900">
              {signerName || "Your Name"}
            </div>
          )}
          {companyName && <div className="text-[11px] font-medium text-slate-700">{companyName}</div>}
          {includeDate && <div className="text-[10px] text-slate-500">{date}</div>}
        </div>
      </div>
    </div>
  );
}