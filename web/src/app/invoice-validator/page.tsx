"use client";

import React, { useState } from "react";
import { exportJson } from "@/lib/smartDocs/exporters";
import {
  validateInvoicePayload,
  type InvoiceValidationReport,
} from "@/lib/smartDocs/invoiceValidator";

const SAMPLE_JSON = JSON.stringify(
  {
    docType: "invoice",
    number: "INV-2026-014",
    issueDate: "2026-12-29",
    currency: "INR",
    supplier: {
      name: "Sample Lab Supplies",
      address: "Surat, Gujarat",
      gstinOrVat: "24AABCS1429B1Z5",
      pan: "AABCS1429B",
    },
    customer: {
      name: "Demo Clinic",
      address: "Surat, Gujarat",
    },
    items: [
      {
        id: "1",
        description: "Diagnostic Kit",
        quantity: "2",
        unitPrice: "500.00",
        discountMode: "percent",
        discountValue: "0",
        taxMode: "gst_split",
        taxRatePct: "18",
        lineSubtotal: "1000.00",
        discountAmount: "0.00",
        taxableAmount: "1000.00",
        cgstAmount: "90.00",
        sgstAmount: "90.00",
        igstAmount: "0.00",
        lineTotal: "1180.00",
      },
    ],
    shippingCharges: "0.00",
    autoRoundOff: false,
    paymentTerms: "Net 15",
    totals: {
      subtotal: "1000.00",
      totalDiscount: "0.00",
      taxableSubtotal: "1000.00",
      cgstTotal: "90.00",
      sgstTotal: "90.00",
      igstTotal: "0.00",
      taxTotal: "180.00",
      shippingCharges: "0.00",
      roundOff: "0.00",
      grandTotal: "1180.00",
    },
  },
  null,
  2
);

export default function InvoiceValidatorPage() {
  const [rawInput, setRawInput] = useState(SAMPLE_JSON);
  const [historyKeys, setHistoryKeys] = useState("INV-2026-001, INV-2026-002");
  const [report, setReport] = useState<InvoiceValidationReport | null>(null);

  function runValidation() {
    const seen = historyKeys.split(/[,\n]+/).map((s) => s.trim()).filter(Boolean);
    setReport(validateInvoicePayload({ rawInput, seenInvoiceKeys: seen }));
  }

  async function handleFileLoad(file?: File) {
    if (!file) return;
    const text = await file.text();
    setRawInput(text);
    const seen = historyKeys.split(/[,\n]+/).map((s) => s.trim()).filter(Boolean);
    setReport(validateInvoicePayload({ rawInput: text, seenInvoiceKeys: seen }));
  }

  return (
    <main className="min-h-screen bg-[#0f0f11] text-white px-4 py-8 md:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#e11d48] font-semibold">
              Smart Documents · PDF work, made simple.
            </p>
            <h1 className="text-2xl md:text-3xl font-bold mt-1">Invoice Validator</h1>
            <p className="text-sm text-zinc-400 mt-1">
              Technical checks for JSON, UBL/XML drafts, identifiers, duplicates, and deterministic math.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={runValidation}
              className="px-4 py-2 rounded bg-[#e11d48] hover:bg-[#be123c] text-sm font-medium"
            >
              Run Validation
            </button>
            {report && (
              <button
                type="button"
                onClick={() => exportJson(report, "invoice-validation-report.json")}
                className="px-3.5 py-2 rounded bg-zinc-800 hover:bg-zinc-700 text-sm"
              >
                Export Report
              </button>
            )}
          </div>
        </header>

        <section className="bg-zinc-900/80 border border-white/10 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="file"
              accept=".json,.xml,.txt,.csv"
              onChange={(e) => handleFileLoad(e.target.files?.[0])}
              className="text-sm text-zinc-300"
            />
            <span className="text-xs text-zinc-400">Ruleset: docnivo-inv-tech-v1.0.0</span>
          </div>

          <label className="block text-xs space-y-1">
            <span className="text-zinc-400">Local Duplicate History (comma or newline separated)</span>
            <input
              value={historyKeys}
              onChange={(e) => setHistoryKeys(e.target.value)}
              className="w-full rounded bg-zinc-950 border border-white/15 px-3 py-2 text-sm"
            />
          </label>

          <label className="block text-xs space-y-1">
            <span className="text-zinc-400">Invoice JSON / XML / Structured Text</span>
            <textarea
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              rows={12}
              className="w-full rounded bg-zinc-950 border border-white/15 p-3 font-mono text-xs"
            />
          </label>
        </section>

        {report && (
          <section className="space-y-4">
            <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
              {report.scopeDisclaimer}
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/30 p-4">
                <p className="text-xs text-emerald-300">Passed Checks</p>
                <p className="text-2xl font-bold mt-1">{report.summary.passedCount}</p>
              </div>
              <div className="rounded-xl border border-amber-500/30 bg-amber-950/30 p-4">
                <p className="text-xs text-amber-300">Warnings</p>
                <p className="text-2xl font-bold mt-1">{report.summary.warningCount}</p>
              </div>
              <div className="rounded-xl border border-rose-500/30 bg-rose-950/30 p-4">
                <p className="text-xs text-rose-300">Errors</p>
                <p className="text-2xl font-bold mt-1">{report.summary.errorCount}</p>
              </div>
            </div>

            {(
              [
                ["Errors", report.errors, "border-rose-500/30"],
                ["Warnings", report.warnings, "border-amber-500/30"],
                ["Passed Checks", report.passed, "border-emerald-500/30"],
              ] as const
            ).map(([title, items, cls]) => (
              <div key={title} className={`rounded-xl border ${cls} bg-zinc-900/70 p-4 space-y-2.5`}>
                <h2 className="text-sm font-semibold">{title}</h2>
                {items.length === 0 ? (
                  <p className="text-xs text-zinc-500">None.</p>
                ) : (
                  items.map((f) => (
                    <div key={f.id} className="border-t border-white/5 pt-2 text-xs space-y-0.5">
                      <p className="font-semibold text-zinc-100">
                        [{f.code}] {f.title}
                      </p>
                      <p className="text-zinc-300">{f.detail}</p>
                      <p className="text-zinc-400">Fix: {f.remediation}</p>
                    </div>
                  ))
                )}
              </div>
            ))}
          </section>
        )}
      </div>
    </main>
  );
}
