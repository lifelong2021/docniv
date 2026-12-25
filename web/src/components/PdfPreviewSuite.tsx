"use client";

import React, { useEffect, useRef, useState } from "react";

export interface PreviewPageMeta {
  pageNumber: number;
  rotation: number;
  deleted: boolean;
}

interface PdfPreviewSuiteProps {
  file: File | null;
  watermarkText?: string;
  showPageNumbers?: boolean;
  onPagesChange?: (pages: PreviewPageMeta[]) => void;
}

export function PdfPreviewSuite({
  file,
  watermarkText = "",
  showPageNumbers = false,
  onPagesChange,
}: PdfPreviewSuiteProps) {
  const [pages, setPages] = useState<PreviewPageMeta[]>([]);
  const [activePage, setActivePage] = useState<number>(1);
  const [zoom, setZoom] = useState<number>(1.15);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>("");

  const mainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const thumbRefs = useRef<Record<number, HTMLCanvasElement | null>>({});
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pdfDocRef = useRef<any>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadPdf() {
      if (!file) {
        pdfDocRef.current = null;
        setPages([]);
        setError("");
        return;
      }
      setLoading(true);
      setError("");
      try {
        const pdfjsLib = await import("pdfjs-dist");
        if (pdfjsLib.GlobalWorkerOptions && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
          pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
            "pdfjs-dist/build/pdf.worker.min.mjs",
            import.meta.url
          ).toString();
        }
        const bytes = new Uint8Array(await file.arrayBuffer());
        const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
        if (cancelled) return;

        pdfDocRef.current = doc;
        const initial: PreviewPageMeta[] = Array.from({ length: doc.numPages }, (_, i) => ({
          pageNumber: i + 1,
          rotation: 0,
          deleted: false,
        }));
        setPages(initial);
        setActivePage(1);
        onPagesChange?.(initial);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to preview PDF.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadPdf();
    return () => {
      cancelled = true;
    };
  }, [file, onPagesChange]);

  useEffect(() => {
    const doc = pdfDocRef.current;
    if (!doc || pages.length === 0) return;

    let cancelled = false;

    async function renderAll() {
      const currentMeta = pages.find((p) => p.pageNumber === activePage) || pages[0];
      if (currentMeta && mainCanvasRef.current) {
        const page = await doc.getPage(currentMeta.pageNumber);
        if (cancelled) return;
        const viewport = page.getViewport({
          scale: zoom,
          rotation: currentMeta.rotation,
        });
        const canvas = mainCanvasRef.current;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);
          await page.render({ canvasContext: ctx, viewport }).promise;

          if (watermarkText.trim()) {
            ctx.save();
            ctx.translate(canvas.width / 2, canvas.height / 2);
            ctx.rotate(-Math.PI / 6);
            ctx.font = `bold ${Math.max(24, Math.floor(canvas.width / 12))}px sans-serif`;
            ctx.fillStyle = "rgba(15, 23, 42, 0.16)";
            ctx.textAlign = "center";
            ctx.fillText(watermarkText.trim(), 0, 0);
            ctx.restore();
          }

          if (showPageNumbers) {
            ctx.save();
            ctx.font = "600 13px sans-serif";
            ctx.fillStyle = "rgba(15, 23, 42, 0.75)";
            ctx.textAlign = "center";
            ctx.fillText(`Page ${currentMeta.pageNumber}`, canvas.width / 2, canvas.height - 18);
            ctx.restore();
          }
        }
      }

      for (const meta of pages) {
        if (cancelled) return;
        const tCanvas = thumbRefs.current[meta.pageNumber];
        if (!tCanvas) continue;
        const page = await doc.getPage(meta.pageNumber);
        const viewport = page.getViewport({ scale: 0.24, rotation: meta.rotation });
        const ctx = tCanvas.getContext("2d");
        if (ctx) {
          tCanvas.width = Math.floor(viewport.width);
          tCanvas.height = Math.floor(viewport.height);
          await page.render({ canvasContext: ctx, viewport }).promise;
        }
      }
    }

    renderAll();
    return () => {
      cancelled = true;
    };
  }, [pages, activePage, zoom, watermarkText, showPageNumbers]);

  const rotatePage = (pageNumber: number, delta = 90) => {
    const next = pages.map((p) =>
      p.pageNumber === pageNumber ? { ...p, rotation: (p.rotation + delta + 360) % 360 } : p
    );
    setPages(next);
    onPagesChange?.(next);
  };

  const toggleDeletePage = (pageNumber: number) => {
    const next = pages.map((p) =>
      p.pageNumber === pageNumber ? { ...p, deleted: !p.deleted } : p
    );
    setPages(next);
    onPagesChange?.(next);
  };

  const movePage = (pageNumber: number, delta: -1 | 1) => {
    const idx = pages.findIndex((p) => p.pageNumber === pageNumber);
    const target = idx + delta;
    if (idx < 0 || target < 0 || target >= pages.length) return;
    const copy = [...pages];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setPages(copy);
    onPagesChange?.(copy);
  };

  if (!file) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-600">
        Select a PDF file to inspect live page thumbnails, zoom, rotate, reorder, or preview watermarks.
      </div>
    );
  }

  if (loading) {
    return <div className="text-sm text-slate-600 py-6">Rendering PDF preview...</div>;
  }

  if (error) {
    return <div className="text-sm text-red-600 py-4">{error}</div>;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-4 border rounded-xl p-3 bg-slate-50 max-h-[560px] overflow-y-auto space-y-2.5">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 px-1">
          Pages ({pages.filter((p) => !p.deleted).length} active / {pages.length} total)
        </div>
        {pages.map((meta) => (
          <div
            key={meta.pageNumber}
            onClick={() => setActivePage(meta.pageNumber)}
            className={`rounded-lg border p-2 cursor-pointer transition ${
              activePage === meta.pageNumber
                ? "border-slate-900 bg-white shadow-sm"
                : "border-slate-200 bg-white/80 hover:border-slate-400"
            } ${meta.deleted ? "opacity-45" : ""}`}
          >
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-medium text-slate-800">
                p.{meta.pageNumber} {meta.deleted ? "(Removed)" : `(${meta.rotation}°)`}
              </span>
              <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                <button type="button" onClick={() => movePage(meta.pageNumber, -1)} className="px-1.5 py-0.5 border rounded text-[11px]">↑</button>
                <button type="button" onClick={() => movePage(meta.pageNumber, 1)} className="px-1.5 py-0.5 border rounded text-[11px]">↓</button>
                <button type="button" onClick={() => rotatePage(meta.pageNumber, 90)} className="px-1.5 py-0.5 border rounded text-[11px]">↻</button>
                <button type="button" onClick={() => toggleDeletePage(meta.pageNumber)} className="px-1.5 py-0.5 border rounded text-[11px] text-red-600">
                  {meta.deleted ? "Undo" : "×"}
                </button>
              </div>
            </div>
            <div className="flex justify-center bg-slate-100 rounded p-1.5 overflow-hidden">
              <canvas
                ref={(el) => {
                  thumbRefs.current[meta.pageNumber] = el;
                }}
                className="max-h-32 w-auto"
              />
            </div>
          </div>
        ))}
      </div>

      <div className="lg:col-span-8 border rounded-xl p-4 bg-slate-100 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white border rounded-lg px-3 py-2 text-xs">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setActivePage((p) => Math.max(1, p - 1))} className="px-2 py-1 border rounded">Prev</button>
            <span className="font-medium">Page {activePage} of {pages.length}</span>
            <button type="button" onClick={() => setActivePage((p) => Math.min(pages.length, p + 1))} className="px-2 py-1 border rounded">Next</button>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))} className="px-2 py-1 border rounded">-</button>
            <span>{Math.round(zoom * 100)}%</span>
            <button type="button" onClick={() => setZoom((z) => Math.min(2.2, +(z + 0.15).toFixed(2)))} className="px-2 py-1 border rounded">+</button>
            <button type="button" onClick={() => rotatePage(activePage, 90)} className="px-2.5 py-1 border rounded bg-slate-900 text-white">Rotate 90°</button>
          </div>
        </div>
        <div className="flex-1 overflow-auto flex items-start justify-center p-4 bg-slate-200/70 rounded-lg min-h-[420px]">
          <canvas ref={mainCanvasRef} className="shadow-lg bg-white max-w-full h-auto" />
        </div>
      </div>
    </div>
  );
}
