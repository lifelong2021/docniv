"use client";

import { useEffect, useRef, useState } from "react";

export type EngineStatus = "online" | "maintenance" | "offline";

interface StatusDotButtonProps {
  status: EngineStatus;
  align?: "left" | "right";
}

const STATUS_META: Record<
  EngineStatus,
  { label: string; detail: string; dot: string; ring: string; badge: string }
> = {
  online: {
    label: "Online",
    detail: "Browser engine ready · 100% local processing",
    dot: "bg-emerald-500",
    ring: "ring-emerald-500/25",
    badge: "text-emerald-700 bg-emerald-50 border-emerald-200",
  },
  maintenance: {
    label: "In maintenance",
    detail: "Updates in progress · Local tools may be limited",
    dot: "bg-amber-500",
    ring: "ring-amber-500/25",
    badge: "text-amber-800 bg-amber-50 border-amber-200",
  },
  offline: {
    label: "Offline",
    detail: "No network connection detected",
    dot: "bg-red-500",
    ring: "ring-red-500/25",
    badge: "text-red-700 bg-red-50 border-red-200",
  },
};

export function StatusDotButton({ status, align = "right" }: StatusDotButtonProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const meta = STATUS_META[status];

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`Status: ${meta.label}`}
        title={meta.label}
        className={`inline-flex h-8 w-8 items-center justify-center rounded-full border border-zinc-200/90 bg-white shadow-2xs transition hover:border-zinc-300 hover:bg-zinc-50 ${
          open ? `ring-4 ${meta.ring}` : ""
        }`}
      >
        <span className={`h-2.5 w-2.5 rounded-full ${meta.dot} ring-4 ${meta.ring}`} />
      </button>

      {open && (
        <div
          role="status"
          className={`absolute top-10 z-50 w-56 rounded-2xl border border-zinc-200 bg-white p-3 shadow-[0_18px_40px_-16px_rgba(9,9,11,0.28)] ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${meta.dot}`} />
            <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.badge}`}>
              {meta.label}
            </span>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-zinc-600">{meta.detail}</p>
        </div>
      )}
    </div>
  );
}