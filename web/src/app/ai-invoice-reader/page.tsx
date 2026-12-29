"use client";

import React, { useMemo, useState } from "react";
import {
  exportInvoiceCsv,
  exportInvoiceDraftXml,
  exportInvoiceExcelXml,
  exportJson,
} from "@/lib/smartDocs/exporters";
import type { ExtractedField, InvoiceDocument, InvoiceLineItem } from "@/lib/smartDocs/types";

type DetectionMode = "idle" | "selectable-text" | "scanned-image" | "unsupported";

function makeField(value: string, confidence: number): ExtractedField<string> {
  const clean = value.trim();
  if (!clean) {
    return {
      value: "Not Detected",
      confidence: 0,
      level: "none",
      needsReview: true,
    };
  }
  const level = confidence >= 0.85 ? "high" : confidence >= 0.6 ? "medium" : "low";
  return {
    value: clean,
    confidence,
    level,
    needsReview: level !== "high",
  };
}

function extractHeuristicFields(rawText: string) {
  const invMatch = rawText.match(/(?:invoice\s*(?:no|#|number)?[:\s-]*)([A-Z0-9/-]{3,})/i);
  const dateMatch = rawText.match(/(?:date|issued)[:\s-]*(\d{2,4}[-/]\d{1,2}[-/]\d{2,4})/i);
  const gstMatch = rawText.match(/\b(\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z])\b/);
  const panMatch = rawText.match(/\b([A-Z]{5}\d{4}[A-Z])\b/);
  const totalMatch = rawText.match(/(?:grand\s*total|total\s*amount|total)[:\s]*(?:₹|rs\.?|inr|\$)?\s*([\d,]+\.\d{2})/i);
  const currencyMatch = rawText.match(/\b(INR|USD|EUR|GBP)\b|₹|\$/i);

  const currency =
    currencyMatch?.[1]?.toUpperCase() ||
    (currencyMatch?.[0] === "₹" ? "INR" : currencyMatch?.[0] === "$" ? "USD" : "Not Detected");

  return {
    supplierName: makeField("", 0),
    customerName: makeField("", 0),
    invoiceNumber: makeField(invMatch?.[1] ?? "", invMatch ? 0.72 : 0),
    invoiceDate: makeField(dateMatch?.[1] ?? "", dateMatch ? 0.7 : 0),
    gstin: makeField(gstMatch?.[1] ?? "", gstMatch ? 0.88 : 0),
    pan: makeField(panMatch?.[1] ?? "", panMatch ? 0.78 : 0),
    currency: makeField(currency, currency !== "Not Detected" ? 0.75 : 0),
    grandTotal: makeField(totalMatch?.[1] ?? "", totalMatch ? 0.74 : 0),
  };
}

export default function AiInvoiceReaderPage() {
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileSizeKb, setFileSizeKb] = useState<number>(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [detectionMode, setDetectionMode] = useState<DetectionMode>("idle");
  const [rawText, setRawText] = useState("");
  const [aiOptIn, setAiOptIn] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [fields, setFields] = useState(() => extractHeuristicFields(""));

  function applyTextExtraction(text: string, mode: DetectionMode, note: string) {
    setDetectionMode(mode);
    setRawText(text);
    setFields(extractHeuristicFields(text));
    setStatusMsg(note);
  }

  async function handleFileSelect(file?: File) {
    if (!file) return;
    const maxBytes = 25 * 1024 * 1024;
    if (file.size > maxBytes) {
      setStatusMsg("File exceeds the 25 MB client-side limit.");
      return;
    }

    setFileName(file.name);
    setFileSizeKb(Math.max(1, Math.round(file.size / 1024)));
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);

    const lower = file.name.toLowerCase();
    if (file.type === "application/pdf" || lower.endsWith(".pdf")) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const decoder = new TextDecoder("latin1");
      const snippet = decoder.decode(bytes.slice(0, 500000));
      const textChunks = Array.from(snippet.matchAll(/\(([^()\\]{2,120})\)/g))
        .map((m) => m[1])
        .filter((t) => /[A-Za-z0-9]/.test(t));
      const joined = textChunks.join(" ").slice(0, 4000);
      if (joined.trim().length >= 24) {
        applyTextExtraction(
          joined,
          "selectable-text",
          "Detected selectable PDF text layer. Review extracted fields and mark missing items as Not Detected."
        );
      } else {
        applyTextExtraction(
          "",
          "scanned-image",
          "No reliable selectable text layer detected. Flagged as scanned PDF; run OCR worker or enter values manually."
        );
      }
      return;
    }

    if (file.type.startsWith("image/") || /\.(png|jpe?g|webp)$/i.test(lower)) {
      applyTextExtraction(
        "",
        "scanned-image",
        "Image document loaded locally. Attach browser OCR worker output or verify fields manually."
      );
      return;
    }

    applyTextExtraction("", "unsupported", "Unsupported file type. Select PDF, JPG, PNG, or WEBP.");
  }

  function updateFieldValue(key: keyof typeof fields, value: string) {
    setFields((prev) => ({
      ...prev,
      [key]: makeField(value === "Not Detected" ? "" : value, value.trim() && value !== "Not Detected" ? 0.95 : 0),
    }));
  }

  const exportDoc: InvoiceDocument = useMemo(() => {
    const totalVal = fields.grandTotal.value === "Not Detected" ? "0.00" : fields.grandTotal.value;
    const item: InvoiceLineItem = {
      id: "extracted-1",
      description: "Extracted Invoice Summary",
      quantity: "1",
      unitPrice: totalVal,
      discountMode: "fixed",
      discountValue: "0",
      taxMode: "none",
      taxRatePct: "0",
      lineSubtotal: totalVal,
      discountAmount: "0.00",
      taxableAmount: totalVal,
      cgstAmount: "0.00",
      sgstAmount: "0.00",
      igstAmount: "0.00",
      lineTotal: totalVal,
    };
    return {
      docType: "invoice",
      number: fields.invoiceNumber.value,
      issueDate: fields.invoiceDate.value,
      currency: fields.currency.value === "Not Detected" ? "INR" : fields.currency.value,
      supplier: {
        name: fields.supplierName.value,
        address: "Not Detected",
        gstinOrVat: fields.gstin.value === "Not Detected" ? undefined : fields.gstin.value,
        pan: fields.pan.value === "Not Detected" ? undefined : fields.pan.value,
      },
      customer: {
        name: fields.customerName.value,
        address: "Not Detected",
      },
      items: [item],
      shippingCharges: "0.00",
      autoRoundOff: false,
      status: "Pending review",
      totals: {
        subtotal: totalVal,
        totalDiscount: "0.00",
        taxableSubtotal: totalVal,
        cgstTotal: "0.00",
        sgstTotal: "0.00",
        igstTotal: "0.00",
        taxTotal: "0.00",
        shippingCharges: "0.00",
        roundOff: "0.00",
        grandTotal: totalVal,
      },
    };
  }, [fields]);

  const reviewCount = Object.values(fields).filter((f) => f.needsReview).length;

  return (
    <main className="min-h-screen bg-[#0f0f11] text-white px-4 py-8 md:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#e11d48] font-semibold">
              Smart Documents · PDF work, made simple.
            </p>
            <h1 className="text-2xl md:text-3xl font-bold mt-1">AI Invoice Reader</h1>
            <p className="text-sm text-zinc-400 mt-1">
              Local-first text vs. scanned detection, confidence indicators, and explicit Not Detected fallbacks.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => exportJson({ fileName, detectionMode, fields, rawText }, "invoice-extraction.json")}
              className="px-3 py-2 rounded bg-zinc-800 hover:bg-zinc-700 text-sm"
            >
              JSON
            </button>
            <button
              type="button"
              onClick={() => exportInvoiceCsv(exportDoc, "invoice-extraction.csv")}
              className="px-3 py-2 rounded bg-zinc-800 hover:bg-zinc-700 text-sm"
            >
              CSV
            </button>
            <button
              type="button"
              onClick={() => exportInvoiceExcelXml(exportDoc, "invoice-extraction.xls")}
              className="px-3 py-2 rounded bg-zinc-800 hover:bg-zinc-700 text-sm"
            >
              Excel (.xls)
            </button>
            <button
              type="button"
              onClick={() => exportInvoiceDraftXml(exportDoc, "invoice-extraction-draft.xml")}
              className="px-3 py-2 rounded bg-zinc-800 hover:bg-zinc-700 text-sm"
            >
              Draft XML
            </button>
          </div>
        </header>

        <section className="bg-zinc-900/80 border border-white/10 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="file"
              accept=".pdf,image/png,image/jpeg,image/webp"
              onChange={(e) => handleFileSelect(e.target.files?.[0])}
              className="text-sm text-zinc-300"
            />
            <div className="flex items-center gap-2 text-xs">
              <span className="px-2.5 py-1 rounded bg-zinc-950 border border-white/10 text-zinc-300">
                Mode: {detectionMode}
              </span>
              <span className="px-2.5 py-1 rounded bg-amber-500/15 border border-amber-400/30 text-amber-200">
                Needs review: {reviewCount}
              </span>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-zinc-400">
            <input
              type="checkbox"
              checked={aiOptIn}
              onChange={(e) => setAiOptIn(e.target.checked)}
            />
            Optional cloud AI assist consent (disabled by default; documents are never uploaded silently).
          </label>

          {statusMsg && <p className="text-xs text-emerald-300">{statusMsg}</p>}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-6 bg-zinc-900/70 border border-white/10 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Source Document Preview</span>
              {fileName && (
                <span>
                  {fileName} ({fileSizeKb} KB)
                </span>
              )}
            </div>
            {previewUrl ? (
              fileName?.toLowerCase().endsWith(".pdf") ? (
                <iframe
                  src={previewUrl}
                  title="PDF preview"
                  className="w-full h-[520px] rounded-lg border border-white/10 bg-zinc-950"
                />
              ) : (
                <img
                  src={previewUrl}
                  alt="Uploaded invoice"
                  className="w-full max-h-[520px] object-contain rounded-lg border border-white/10 bg-zinc-950"
                />
              )
            ) : (
              <div className="h-[320px] rounded-lg border border-dashed border-white/15 flex items-center justify-center text-sm text-zinc-500">
                Select a PDF, JPG, PNG, or WEBP invoice to inspect locally.
              </div>
            )}
          </section>

          <section className="lg:col-span-6 bg-zinc-900/70 border border-white/10 rounded-xl p-4 space-y-3">
            <h2 className="text-sm font-semibold text-zinc-200">Extracted Fields (Editable)</h2>
            {(
              [
                ["supplierName", "Supplier Name"],
                ["customerName", "Customer Name"],
                ["invoiceNumber", "Invoice Number"],
                ["invoiceDate", "Invoice Date"],
                ["gstin", "GSTIN / VAT"],
                ["pan", "PAN"],
                ["currency", "Currency"],
                ["grandTotal", "Grand Total"],
              ] as const
            ).map(([key, label]) => {
              const f = fields[key];
              return (
                <div key={key} className="grid grid-cols-12 gap-2 items-center border-t border-white/5 pt-2.5">
                  <div className="col-span-4 text-xs">
                    <p className="font-medium text-zinc-200">{label}</p>
                    <p className="text-[11px] text-zinc-400">
                      Conf: {Math.round(f.confidence * 100)}% {f.needsReview ? "· Review" : ""}
                    </p>
                  </div>
                  <input
                    value={f.value}
                    onChange={(e) => updateFieldValue(key, e.target.value)}
                    className="col-span-8 rounded bg-zinc-950 border border-white/15 px-2.5 py-1.5 text-sm"
                  />
                </div>
              );
            })}

            <div className="pt-2">
              <label className="block text-xs text-zinc-400 mb-1">Detected Text Snippet (Read-only Audit)</label>
              <textarea
                readOnly
                value={rawText || "No selectable text extracted yet."}
                rows={4}
                className="w-full rounded bg-zinc-950 border border-white/10 p-2 text-xs text-zinc-300"
              />
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
