"use client";
import { useState } from "react";

export interface EditorAction {
  id: string;
  kind: "text" | "image" | "shape" | "highlight" | "draw" | "watermark";
  page: number;
  label: string;
}

export function PdfEditorCanvas() {
  const [actions, setActions] = useState<EditorAction[]>([]);
  const [history, setHistory] = useState<EditorAction[][]>([]);

  const addAction = (kind: EditorAction["kind"], page = 1) => {
    setHistory((prev) => [...prev, actions]);
    setActions((prev) => [
      ...prev,
      { id: `${Date.now()}-${page}`, kind, page, label: `${kind} on p.${page}` },
    ]);
  };

  const undo = () => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setActions(last);
      return prev.slice(0, -1);
    });
  };

  return (
    <div className="border rounded-xl p-4 bg-white space-y-3">
      <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
        Note: Adding overlays, annotations, and flattening forms is supported; editing existing PDF text in place is not promised.
      </p>
      <div className="flex flex-wrap gap-2">
        {(["text", "image", "shape", "highlight", "draw", "watermark"] as const).map((kind) => (
          <button
            key={kind}
            type="button"
            onClick={() => addAction(kind)}
            className="px-3 py-1.5 text-xs border rounded-lg bg-slate-50 hover:bg-slate-100 capitalize"
          >
            Add {kind}
          </button>
        ))}
        <button
          type="button"
          onClick={undo}
          disabled={history.length === 0}
          className="px-3 py-1.5 text-xs border rounded-lg disabled:opacity-40"
        >
          Undo
        </button>
      </div>
      <div className="text-xs text-slate-600">
        Queued edits: {actions.length === 0 ? "None" : actions.map((a) => a.label).join(", ")}
      </div>
    </div>
  );
}
