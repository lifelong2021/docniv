"use client";

export interface PageItem {
  index: number;
  rotation: number;
  label: string;
}

interface PageThumbnailsProps {
  pages: PageItem[];
  onRotate: (pos: number) => void;
  onRemove: (pos: number) => void;
  onMove: (pos: number, delta: number) => void;
}

export function PageThumbnails({ pages, onRotate, onRemove, onMove }: PageThumbnailsProps) {
  if (pages.length === 0) return null;
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {pages.map((p, pos) => (
        <div key={`${p.index}-${pos}`} className="border rounded-lg p-3 bg-slate-50 flex flex-col justify-between gap-2">
          <div className="text-xs font-medium text-slate-700">
            {p.label} <span className="text-slate-400">({p.rotation}deg)</span>
          </div>
          <div className="flex flex-wrap gap-1">
            <button type="button" onClick={() => onMove(pos, -1)} className="px-2 py-0.5 text-xs border rounded bg-white">Prev</button>
            <button type="button" onClick={() => onMove(pos, 1)} className="px-2 py-0.5 text-xs border rounded bg-white">Next</button>
            <button type="button" onClick={() => onRotate(pos)} className="px-2 py-0.5 text-xs border rounded bg-white">Rotate</button>
            <button type="button" onClick={() => onRemove(pos)} className="px-2 py-0.5 text-xs border rounded bg-white text-red-600">Remove</button>
          </div>
        </div>
      ))}
    </div>
  );
}
