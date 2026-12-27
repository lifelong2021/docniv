"use client";

import { useEffect, useState } from "react";
import { Download, Lock, ShieldAlert, WifiOff } from "lucide-react";
import {
  formatChainProofText,
  sha256OfBytes,
  type HashChainEntry,
} from "@/lib/isolationProof";

interface IsolationProofCardProps {
  sourceName?: string;
  sourceBytes?: Uint8Array | null;
  outputName?: string;
  outputBytes?: Uint8Array | null;
  stepsApplied?: string[];
}

export function IsolationProofCard({
  sourceName = "input.pdf",
  sourceBytes = null,
  outputName = "output.pdf",
  outputBytes = null,
  stepsApplied = ["local-process"],
}: IsolationProofCardProps) {
  const [chain, setChain] = useState<HashChainEntry[]>([]);
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator === "undefined" ? false : !navigator.onLine
  );

  useEffect(() => {
    const sync = () => setIsOffline(!navigator.onLine);
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const next: HashChainEntry[] = [];
      const now = new Date().toISOString();
      if (sourceBytes && sourceBytes.length > 0) {
        next.push({
          step: "original",
          fileName: sourceName,
          bytes: sourceBytes.length,
          sha256: await sha256OfBytes(sourceBytes),
          timestamp: now,
        });
      }
      if (outputBytes && outputBytes.length > 0) {
        next.push({
          step: stepsApplied.join(" -> ") || "export",
          fileName: outputName,
          bytes: outputBytes.length,
          sha256: await sha256OfBytes(outputBytes),
          timestamp: now,
        });
      }
      if (active) setChain(next);
    })();
    return () => {
      active = false;
    };
  }, [sourceName, sourceBytes, outputName, outputBytes, stepsApplied]);

  if (chain.length === 0) return null;

  const downloadProof = () => {
    const blob = new Blob([formatChainProofText(chain, isOffline)], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "docnivo-hash-chain-proof.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-2xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {isOffline ? (
            <WifiOff className="h-4 w-4 text-emerald-600" />
          ) : (
            <Lock className="h-4 w-4 text-zinc-800" />
          )}
          <span className="text-xs font-bold text-zinc-950">Zero-Upload Hash Chain</span>
          <span
            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
              isOffline
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-zinc-200 bg-zinc-100 text-zinc-700"
            }`}
          >
            {isOffline ? "Offline Verified" : "Local Only · No Upload"}
          </span>
        </div>

        <button
          type="button"
          onClick={downloadProof}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-semibold text-zinc-800 hover:bg-zinc-100 transition"
        >
          <Download className="h-3 w-3 text-red-600" />
          <span>Proof .TXT</span>
        </button>
      </div>

      <div className="space-y-1.5">
        {chain.map((item, idx) => (
          <div
            key={`${item.step}-${idx}`}
            className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 px-3 py-2 text-[11px]"
          >
            <div className="flex items-center justify-between gap-2 font-semibold text-zinc-900">
              <span className="truncate">
                {idx + 1}. {item.step} — {item.fileName}
              </span>
              <span className="font-mono text-zinc-500 shrink-0">
                {(item.bytes / 1024).toFixed(1)} KB
              </span>
            </div>
            <div className="mt-0.5 font-mono text-[10px] text-zinc-600 truncate">
              SHA-256: {item.sha256}
            </div>
          </div>
        ))}
      </div>

      {!isOffline && (
        <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
          <span>Tip: Turn on Airplane/Offline mode in DevTools to double-verify isolation.</span>
        </div>
      )}
    </div>
  );
}