"use client";

import React, { useEffect, useRef, useState } from "react";
import { FileText, Maximize2, RotateCw, Trash2, X } from "lucide-react";
import { PdfPreviewSuite, type PreviewPageMeta } from "./PdfPreviewSuite";

interface MergePreviewRailProps {
  files: File[];
  activeFileIndex: number;
  onSelectFile: (index: number) => void;
  onRemoveFile: (index: number) => void;
  onRotateFile?: (index: number) => void;
  watermarkText?: string;
  showPageNumbers?: boolean;
  onPagesChange?: (pages: PreviewPageMeta[]) => void;
}

function PdfMiniCard({
  file,
  index,
  selected,
  onSelect,
  onRemove,
  onInspect,
}: {
  file: File;
  index: number;
  selected: boolean;
  onSelect: () => void;
  onRemove: () => void;
  onInspect: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pages, setPages] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) return;

    (async () => {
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
        setPages(doc.numPages);

        const page = await doc.getPage(1);
        const viewport = page.getViewport({ scale: 0.34 });
        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        await page.render({ canvasContext: ctx, viewport, canvas: canvasRef.current } as Parameters<typeof page.render>[0]).promise;
      } catch {
        // fallback icon stays visible
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [file]);

  const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");

  return (
    <div
      onClick={onSelect}
      className={`group relative rounded-2xl border bg-white p-2.5 transition cursor-pointer ${
        selected
          ? "border-red-600 ring-2 ring-red-600/15 shadow-sm"
          : "border-zinc-200/90 shadow-[0_8px_24px_-14px_rgba(9,9,11,0.18)] hover:border-zinc-300"
      }`}
    >
      <div className="flex items-center justify-between gap-1 mb-1.5 px-0.5">
        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-zinc-100 text-zinc-700">
          #{index + 1} {pages ? `· ${pages}p` : ""}
        </span>
        <div className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            title="Inspect full preview"
            onClick={onInspect}
            className="p-1 rounded-md text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100"
          >
            <Maximize2 className="w-3 h-3" />
          </button>
          <button
            type="button"
            title="Remove file"
            onClick={onRemove}
            className="p-1 rounded-md text-zinc-400 hover:text-red-600 hover:bg-red-50"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>

      <div className="h-32 rounded-xl bg-zinc-50 border border-zinc-100 flex items-center justify-center overflow-hidden">
        {isPdf ? (
          <canvas ref={canvasRef} className="max-h-full w-auto object-contain shadow-2xs bg-white" />
        ) : (
          <FileText className="w-7 h-7 text-zinc-400" />
        )}
      </div>

      <div className="mt-2 px-0.5 text-[11px] font-medium text-zinc-700 truncate" title={file.name}>
        {file.name}
      </div>
    </div>
  );
}

export function MergePreviewRail({
  files,
  activeFileIndex,
  onSelectFile,
  onRemoveFile,
  watermarkText = "",
  showPageNumbers = false,
  onPagesChange,
}: MergePreviewRailProps) {
  const [inspectOpen, setInspectOpen] = useState(false);

  if (files.length === 0) return null;

  const inspectedFile = files[activeFileIndex] || files[0];

  return (
    <>
      <aside className="rounded-3xl bg-white border border-zinc-200/90 shadow-[0_14px_40px_-24px_rgba(9,9,11,0.2)] p-4 space-y-3">
        <div className="flex items-center justify-between px-1">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-900">
              Preview Queue ({files.length})
            </h3>
            <p className="text-[11px] text-zinc-500">Click any PDF to inspect or expand</p>
          </div>
          <button
            type="button"
            onClick={() => setInspectOpen(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 text-[11px] font-medium text-zinc-800 hover:bg-zinc-50"
          >
            <Maximize2 className="w-3 h-3" />
            <span>Expand</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 max-h-[460px] overflow-y-auto pr-0.5">
          {files.map((file, idx) => (
            <PdfMiniCard
              key={`${file.name}-${file.size}-${idx}`}
              file={file}
              index={idx}
              selected={idx === activeFileIndex}
              onSelect={() => onSelectFile(idx)}
              onRemove={() => onRemoveFile(idx)}
              onInspect={() => {
                onSelectFile(idx);
                setInspectOpen(true);
              }}
            />
          ))}
        </div>
      </aside>

      {inspectOpen && (
        <div
          className="fixed inset-0 z-50 bg-zinc-950/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setInspectOpen(false)}
        >
          <div
            className="w-full max-w-5xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white border border-zinc-200 shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-3">
              <div className="flex items-center gap-2 overflow-x-auto">
                {files.map((f, i) => (
                  <button
                    key={`${f.name}-${i}`}
                    type="button"
                    onClick={() => onSelectFile(i)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap border ${
                      i === activeFileIndex
                        ? "bg-red-600 text-white border-red-600"
                        : "bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100"
                    }`}
                  >
                    #{i + 1} {f.name}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setInspectOpen(false)}
                className="p-2 rounded-xl border border-zinc-200 hover:bg-zinc-100 text-zinc-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <PdfPreviewSuite
              file={inspectedFile}
              watermarkText={watermarkText}
              showPageNumbers={showPageNumbers}
              onPagesChange={onPagesChange}
            />
          </div>
        </div>
      )}
    </>
  );
}
