"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Download, ShieldCheck, XCircle } from "lucide-react";
import {
  PORTAL_RULES,
  auditPdfLocally,
  buildVerificationReceiptText,
  type PdfAuditReport,
} from "@/lib/pdfVerify";

interface PortalAuditCardProps {
  fileName: string;
  bytes: Uint8Array | null;
}

export function PortalAuditCard({ fileName, bytes }: PortalAuditCardProps) {
  const [ruleId, setRuleId] = useState<string>(PORTAL_RULES[0].id);
  const [report, setReport] = useState<PdfAuditReport | null>(null);

  const activeRule = PORTAL_RULES.find((r) => r.id === ruleId) ?? PORTAL_RULES[0];

  useEffect(() => {
    let cancelled = false;
    if (!bytes || bytes.length === 0) {
      setReport(null);
      return;
    }
    auditPdfLocally(fileName, bytes, activeRule).then((res) => {
      if (!cancelled) setReport(res);
    });
    return () => {
      cancelled = true;
    };
  }, [fileName, bytes, activeRule]);

  if (!bytes || !report) return null;

  const downloadReceipt = () => {
    const text = buildVerificationReceiptText(report, activeRule.label);
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileName.replace(/\.pdf$/i, "")}-sha256-receipt.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-2xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-red-600" />
          <span className="text-xs font-bold text-zinc-950">Portal Compliance & SHA-256 Receipt</span>
        </div>

        <select
          value={ruleId}
          onChange={(e) => setRuleId(e.target.value)}
          aria-label="Portal compliance preset"
          className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-semibold text-zinc-800 focus:border-red-400 focus:outline-none"
        >
          {PORTAL_RULES.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {report.checks.map((c) => (
          <div
            key={c.label}
            className={`rounded-xl border px-3 py-2 text-xs ${
              c.passed
                ? "border-emerald-200/80 bg-emerald-50/60 text-emerald-900"
                : "border-amber-200/80 bg-amber-50/60 text-amber-900"
            }`}
          >
            <div className="flex items-center gap-1.5 font-semibold">
              {c.passed ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
              ) : (
                <XCircle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
              )}
              <span>{c.label}</span>
            </div>
            <div className="mt-0.5 text-[11px] opacity-85">{c.detail}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-zinc-200/80 bg-zinc-50 px-3 py-2">
        <div className="min-w-0 font-mono text-[11px] text-zinc-600 truncate">
          SHA-256: <span className="text-zinc-900">{report.sha256}</span>
        </div>
        <button
          type="button"
          onClick={downloadReceipt}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-800 hover:bg-zinc-100 transition"
        >
          <Download className="h-3 w-3 text-red-600" />
          <span>Receipt .TXT</span>
        </button>
      </div>
    </div>
  );
}