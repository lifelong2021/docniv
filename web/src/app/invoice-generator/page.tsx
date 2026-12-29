"use client";

import React, { useMemo, useState } from "react";
import { calculateInvoiceTotals } from "@/lib/smartDocs/invoiceMath";
import {
  exportInvoiceCsv,
  exportInvoiceDraftXml,
  exportInvoiceExcelXml,
  exportJson,
} from "@/lib/smartDocs/exporters";
import type { InvoiceDocument, InvoiceLineItem } from "@/lib/smartDocs/types";

type CreationMode = "manual" | "ai" | "document" | "spreadsheet";

function emptyItem(id: string): InvoiceLineItem {
  return {
    id,
    description: "",
    hsnSac: "",
    quantity: "1",
    unitPrice: "0.00",
    discountMode: "percent",
    discountValue: "0",
    taxMode: "gst_split",
    taxRatePct: "18",
    lineSubtotal: "0.00",
    discountAmount: "0.00",
    taxableAmount: "0.00",
    cgstAmount: "0.00",
    sgstAmount: "0.00",
    igstAmount: "0.00",
    lineTotal: "0.00",
  };
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export default function InvoiceGeneratorPage() {
  const [mode, setMode] = useState<CreationMode>("manual");
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiConsent, setAiConsent] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const [docType, setDocType] = useState<InvoiceDocument["docType"]>("invoice");
  const [number, setNumber] = useState("INV-2026-001");
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState("");
  const [currency, setCurrency] = useState("INR");

  const [companyLogoDataUrl, setCompanyLogoDataUrl] = useState<string | undefined>(undefined);
  const [supplierName, setSupplierName] = useState("");
  const [supplierAddress, setSupplierAddress] = useState("");
  const [supplierGstin, setSupplierGstin] = useState("");
  const [supplierPan, setSupplierPan] = useState("");

  const [customerName, setCustomerName] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [customerGstin, setCustomerGstin] = useState("");

  const [items, setItems] = useState<InvoiceLineItem[]>([emptyItem("item-1")]);
  const [shippingCharges, setShippingCharges] = useState("0.00");
  const [autoRoundOff, setAutoRoundOff] = useState(true);
  const [paymentTerms, setPaymentTerms] = useState("Net 15");
  const [paymentInstructions, setPaymentInstructions] = useState("");
  const [notes, setNotes] = useState("");
  const [signatureText, setSignatureText] = useState("");

  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [ifscOrSwift, setIfscOrSwift] = useState("");

  const { computedItems, totals } = useMemo(
    () => calculateInvoiceTotals(items, shippingCharges, autoRoundOff),
    [items, shippingCharges, autoRoundOff]
  );

  const invoiceDoc: InvoiceDocument = useMemo(
    () => ({
      docType,
      number,
      issueDate,
      dueDate: dueDate || undefined,
      currency,
      companyLogoDataUrl,
      supplier: {
        name: supplierName || "Not Detected",
        address: supplierAddress || "Not Detected",
        gstinOrVat: supplierGstin || undefined,
        pan: supplierPan || undefined,
      },
      customer: {
        name: customerName || "Not Detected",
        address: customerAddress || "Not Detected",
        gstinOrVat: customerGstin || undefined,
      },
      items: computedItems,
      shippingCharges,
      autoRoundOff,
      paymentTerms: paymentTerms || undefined,
      paymentInstructions: paymentInstructions || undefined,
      notes: notes || undefined,
      signatureText: signatureText || undefined,
      bankDetails: {
        bankName: bankName || undefined,
        accountNumber: accountNumber || undefined,
        ifscOrSwift: ifscOrSwift || undefined,
      },
      status: "Draft",
      totals,
    }),
    [
      docType,
      number,
      issueDate,
      dueDate,
      currency,
      companyLogoDataUrl,
      supplierName,
      supplierAddress,
      supplierGstin,
      supplierPan,
      customerName,
      customerAddress,
      customerGstin,
      computedItems,
      shippingCharges,
      autoRoundOff,
      paymentTerms,
      paymentInstructions,
      notes,
      signatureText,
      bankName,
      accountNumber,
      ifscOrSwift,
      totals,
    ]
  );

  function updateItem(id: string, patch: Partial<InvoiceLineItem>) {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  }

  function addItem() {
    setItems((prev) => [...prev, emptyItem(`item-${Date.now()}-${prev.length + 1}`)]);
  }

  function removeItem(id: string) {
    setItems((prev) => (prev.length > 1 ? prev.filter((it) => it.id !== id) : prev));
  }

  function handleLogoUpload(file?: File) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCompanyLogoDataUrl(reader.result);
        setStatusNote(`Loaded logo: ${file.name}`);
      }
    };
    reader.readAsDataURL(file);
  }

  function handleAiDraftParse() {
    if (!aiConsent) {
      setStatusNote("Please confirm AI disclosure before parsing a prompt.");
      return;
    }
    const text = aiPrompt.trim();
    if (!text) return;

    const lines = text
      .split(/\n|;/)
      .map((l) => l.trim())
      .filter(Boolean);

    const parsed: InvoiceLineItem[] = lines.map((line, idx) => {
      const rateMatch = line.match(/(?:₹|rs\.?|inr|\$)?\s*(\d+(?:\.\d+)?)/i);
      const qtyMatch = line.match(/\b(\d+)\s*(?:x|qty|units?|pcs?)\b/i);
      return {
        ...emptyItem(`ai-${idx + 1}`),
        description: line.replace(/(?:₹|rs\.?|inr|\$)?\s*\d+(?:\.\d+)?/i, "").trim() || line,
        quantity: qtyMatch ? qtyMatch[1] : "1",
        unitPrice: rateMatch ? rateMatch[1] : "0.00",
      };
    });

    if (parsed.length > 0) {
      setItems(parsed);
      setStatusNote(`Drafted ${parsed.length} line item(s) from prompt. Review all figures before exporting.`);
    }
  }

  async function handleCsvImport(file?: File) {
    if (!file) return;
    const raw = await file.text();
    const rows = raw
      .split(/\r?\n/)
      .map((r) => r.trim())
      .filter(Boolean);
    if (rows.length < 2) {
      setStatusNote("CSV needs a header row and at least one item row.");
      return;
    }
    const headers = parseCsvLine(rows[0]).map((h) => h.toLowerCase());
    const idxDesc = headers.findIndex((h) => h.includes("desc") || h.includes("item"));
    const idxHsn = headers.findIndex((h) => h.includes("hsn") || h.includes("sac"));
    const idxQty = headers.findIndex((h) => h.includes("qty") || h.includes("quantity"));
    const idxRate = headers.findIndex((h) => h.includes("rate") || h.includes("price"));
    const idxTax = headers.findIndex((h) => h.includes("tax") || h.includes("gst"));

    const imported: InvoiceLineItem[] = rows.slice(1).map((r, i) => {
      const cols = parseCsvLine(r);
      return {
        ...emptyItem(`csv-${i + 1}`),
        description: cols[idxDesc >= 0 ? idxDesc : 0] || `Row ${i + 1}`,
        hsnSac: idxHsn >= 0 ? cols[idxHsn] || "" : "",
        quantity: idxQty >= 0 ? cols[idxQty] || "1" : "1",
        unitPrice: idxRate >= 0 ? cols[idxRate] || "0.00" : "0.00",
        taxRatePct: idxTax >= 0 ? cols[idxTax] || "18" : "18",
      };
    });

    setItems(imported);
    setStatusNote(`Imported ${imported.length} line item(s) from ${file.name}.`);
  }

  function handleSourceDocImport(file?: File) {
    if (!file) return;
    const baseName = file.name.replace(/\.[^.]+$/, "");
    const numMatch = baseName.match(/(INV[-_ ]?\d+|#\d+)/i);
    if (numMatch) setNumber(numMatch[1].replace(/\s+/g, "-").toUpperCase());
    setNotes((prev) => prev || `Imported from source file: ${file.name}`);
    setStatusNote(`Attached ${file.name} for reference. Verify extracted fields manually.`);
  }

  return (
    <main className="min-h-screen bg-[#0f0f11] text-white px-4 py-8 md:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#e11d48] font-semibold">
              Smart Documents · PDF work, made simple.
            </p>
            <h1 className="text-2xl md:text-3xl font-bold mt-1">Invoice Generator</h1>
            <p className="text-sm text-zinc-400 mt-1">
              Deterministic decimal totals, live preview, local-first exports, and multi-mode drafting.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2 rounded bg-[#e11d48] hover:bg-[#be123c] text-sm font-medium"
            >
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={() => exportInvoiceCsv(invoiceDoc, `${number || "invoice"}.csv`)}
              className="px-3 py-2 rounded bg-zinc-800 hover:bg-zinc-700 text-sm"
            >
              CSV
            </button>
            <button
              type="button"
              onClick={() => exportInvoiceExcelXml(invoiceDoc, `${number || "invoice"}.xls`)}
              className="px-3 py-2 rounded bg-zinc-800 hover:bg-zinc-700 text-sm"
            >
              Excel (.xls)
            </button>
            <button
              type="button"
              onClick={() => exportJson(invoiceDoc, `${number || "invoice"}.json`)}
              className="px-3 py-2 rounded bg-zinc-800 hover:bg-zinc-700 text-sm"
            >
              JSON
            </button>
            <button
              type="button"
              onClick={() => exportInvoiceDraftXml(invoiceDoc, `${number || "invoice"}-ubl-draft.xml`)}
              className="px-3 py-2 rounded bg-zinc-800 hover:bg-zinc-700 text-sm"
            >
              Draft XML
            </button>
          </div>
        </header>

        {/* Creation Modes */}
        <section className="bg-zinc-900/80 border border-white/10 rounded-xl p-4 space-y-3 print:hidden">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["manual", "Manual Entry"],
                ["ai", "AI-Assisted Prompt"],
                ["document", "From PDF / Scan"],
                ["spreadsheet", "Import CSV / Excel"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setMode(key)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium border ${
                  mode === key
                    ? "bg-[#e11d48]/20 border-[#e11d48] text-white"
                    : "bg-zinc-950 border-white/10 text-zinc-300 hover:border-white/25"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {mode === "ai" && (
            <div className="space-y-2 pt-1">
              <p className="text-xs text-amber-300">
                Disclosure: Prompt parsing runs locally in this draft helper; external AI features require explicit opt-in and never calculate final tax totals.
              </p>
              <textarea
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                rows={3}
                placeholder="Example: 2x Pathology Kit 1200; Consulting fee 2500"
                className="w-full rounded-lg bg-zinc-950 border border-white/15 p-2.5 text-sm"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs text-zinc-300">
                  <input
                    type="checkbox"
                    checked={aiConsent}
                    onChange={(e) => setAiConsent(e.target.checked)}
                  />
                  I understand AI drafting is assistance only and requires manual verification.
                </label>
                <button
                  type="button"
                  onClick={handleAiDraftParse}
                  className="px-3 py-1.5 rounded bg-[#e11d48] text-sm font-medium"
                >
                  Draft Line Items
                </button>
              </div>
            </div>
          )}

          {mode === "document" && (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <input
                type="file"
                accept=".pdf,image/png,image/jpeg,image/webp"
                onChange={(e) => handleSourceDocImport(e.target.files?.[0])}
                className="text-sm text-zinc-300"
              />
              <span className="text-xs text-zinc-400">
                Imports reference metadata without fabricating missing fields.
              </span>
            </div>
          )}

          {mode === "spreadsheet" && (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => handleCsvImport(e.target.files?.[0])}
                className="text-sm text-zinc-300"
              />
              <span className="text-xs text-zinc-400">
                Expected columns: description, hsn/sac, quantity, unit price, tax rate.
              </span>
            </div>
          )}

          {statusNote && <p className="text-xs text-emerald-300">{statusNote}</p>}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Form Column */}
          <section className="lg:col-span-7 space-y-5 print:hidden">
            <div className="bg-zinc-900/70 border border-white/10 rounded-xl p-4 grid grid-cols-2 md:grid-cols-4 gap-3">
              <label className="text-xs space-y-1">
                <span className="text-zinc-400">Document Type</span>
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value as InvoiceDocument["docType"])}
                  className="w-full rounded bg-zinc-950 border border-white/15 px-2.5 py-2 text-sm"
                >
                  <option value="invoice">Invoice</option>
                  <option value="quotation">Quotation</option>
                  <option value="purchase_order">Purchase Order</option>
                  <option value="proforma_invoice">Proforma Invoice</option>
                  <option value="credit_note">Credit Note</option>
                </select>
              </label>
              <label className="text-xs space-y-1">
                <span className="text-zinc-400">Number</span>
                <input
                  value={number}
                  onChange={(e) => setNumber(e.target.value)}
                  className="w-full rounded bg-zinc-950 border border-white/15 px-2.5 py-2 text-sm"
                />
              </label>
              <label className="text-xs space-y-1">
                <span className="text-zinc-400">Issue Date</span>
                <input
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className="w-full rounded bg-zinc-950 border border-white/15 px-2.5 py-2 text-sm"
                />
              </label>
              <label className="text-xs space-y-1">
                <span className="text-zinc-400">Currency</span>
                <input
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                  className="w-full rounded bg-zinc-950 border border-white/15 px-2.5 py-2 text-sm"
                />
              </label>
            </div>

            <div className="bg-zinc-900/70 border border-white/10 rounded-xl p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2.5">
                <h2 className="text-sm font-semibold text-zinc-200">Supplier / Business</h2>
                <input
                  placeholder="Business name"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  className="w-full rounded bg-zinc-950 border border-white/15 px-2.5 py-2 text-sm"
                />
                <input
                  placeholder="Address"
                  value={supplierAddress}
                  onChange={(e) => setSupplierAddress(e.target.value)}
                  className="w-full rounded bg-zinc-950 border border-white/15 px-2.5 py-2 text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    placeholder="GSTIN / VAT"
                    value={supplierGstin}
                    onChange={(e) => setSupplierGstin(e.target.value)}
                    className="rounded bg-zinc-950 border border-white/15 px-2.5 py-2 text-sm"
                  />
                  <input
                    placeholder="PAN"
                    value={supplierPan}
                    onChange={(e) => setSupplierPan(e.target.value)}
                    className="rounded bg-zinc-950 border border-white/15 px-2.5 py-2 text-sm"
                  />
                </div>
                <label className="block text-xs text-zinc-400 pt-1">
                  Logo upload
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleLogoUpload(e.target.files?.[0])}
                    className="block mt-1 text-xs text-zinc-300"
                  />
                </label>
              </div>

              <div className="space-y-2.5">
                <h2 className="text-sm font-semibold text-zinc-200">Customer / Bill To</h2>
                <input
                  placeholder="Customer name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full rounded bg-zinc-950 border border-white/15 px-2.5 py-2 text-sm"
                />
                <input
                  placeholder="Address"
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  className="w-full rounded bg-zinc-950 border border-white/15 px-2.5 py-2 text-sm"
                />
                <input
                  placeholder="Customer GSTIN / VAT"
                  value={customerGstin}
                  onChange={(e) => setCustomerGstin(e.target.value)}
                  className="w-full rounded bg-zinc-950 border border-white/15 px-2.5 py-2 text-sm"
                />
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full rounded bg-zinc-950 border border-white/15 px-2.5 py-2 text-sm"
                />
              </div>
            </div>

            {/* Line Items */}
            <div className="bg-zinc-900/70 border border-white/10 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">Line Items</h2>
                <button
                  type="button"
                  onClick={addItem}
                  className="px-3 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-xs font-medium"
                >
                  + Add Item
                </button>
              </div>

              {items.map((item) => (
                <div key={item.id} className="grid grid-cols-12 gap-2 items-center border-t border-white/5 pt-3">
                  <input
                    placeholder="Description"
                    value={item.description}
                    onChange={(e) => updateItem(item.id, { description: e.target.value })}
                    className="col-span-12 md:col-span-4 rounded bg-zinc-950 border border-white/15 px-2 py-1.5 text-sm"
                  />
                  <input
                    placeholder="HSN/SAC"
                    value={item.hsnSac ?? ""}
                    onChange={(e) => updateItem(item.id, { hsnSac: e.target.value })}
                    className="col-span-4 md:col-span-2 rounded bg-zinc-950 border border-white/15 px-2 py-1.5 text-sm"
                  />
                  <input
                    placeholder="Qty"
                    value={item.quantity}
                    onChange={(e) => updateItem(item.id, { quantity: e.target.value })}
                    className="col-span-4 md:col-span-1 rounded bg-zinc-950 border border-white/15 px-2 py-1.5 text-sm"
                  />
                  <input
                    placeholder="Rate"
                    value={item.unitPrice}
                    onChange={(e) => updateItem(item.id, { unitPrice: e.target.value })}
                    className="col-span-4 md:col-span-2 rounded bg-zinc-950 border border-white/15 px-2 py-1.5 text-sm"
                  />
                  <select
                    value={item.taxMode}
                    onChange={(e) =>
                      updateItem(item.id, { taxMode: e.target.value as InvoiceLineItem["taxMode"] })
                    }
                    className="col-span-6 md:col-span-2 rounded bg-zinc-950 border border-white/15 px-1.5 py-1.5 text-xs"
                  >
                    <option value="gst_split">CGST+SGST</option>
                    <option value="igst">IGST</option>
                    <option value="vat">VAT</option>
                    <option value="none">No Tax</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    className="col-span-6 md:col-span-1 text-xs text-rose-400 hover:text-rose-300 text-right"
                  >
                    Remove
                  </button>
                </div>
              ))}

              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 pt-2">
                <label className="text-xs space-y-1">
                  <span className="text-zinc-400">Shipping Charges</span>
                  <input
                    value={shippingCharges}
                    onChange={(e) => setShippingCharges(e.target.value)}
                    className="w-full rounded bg-zinc-950 border border-white/15 px-2.5 py-1.5 text-sm"
                  />
                </label>
                <label className="flex items-center gap-2 text-xs text-zinc-300 pt-5">
                  <input
                    type="checkbox"
                    checked={autoRoundOff}
                    onChange={(e) => setAutoRoundOff(e.target.checked)}
                  />
                  Auto Round-off
                </label>
              </div>
            </div>

            {/* Terms & Bank */}
            <div className="bg-zinc-900/70 border border-white/10 rounded-xl p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                placeholder="Payment terms"
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value)}
                className="rounded bg-zinc-950 border border-white/15 px-2.5 py-2 text-sm"
              />
              <input
                placeholder="Signature / Authorized Signatory"
                value={signatureText}
                onChange={(e) => setSignatureText(e.target.value)}
                className="rounded bg-zinc-950 border border-white/15 px-2.5 py-2 text-sm"
              />
              <input
                placeholder="Bank name"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="rounded bg-zinc-950 border border-white/15 px-2.5 py-2 text-sm"
              />
              <input
                placeholder="Account number & IFSC/SWIFT"
                value={`${accountNumber}${ifscOrSwift ? ` / ${ifscOrSwift}` : ""}`}
                onChange={(e) => {
                  const [acc, ifsc] = e.target.value.split("/").map((s) => s.trim());
                  setAccountNumber(acc || "");
                  setIfscOrSwift(ifsc || "");
                }}
                className="rounded bg-zinc-950 border border-white/15 px-2.5 py-2 text-sm"
              />
              <textarea
                placeholder="Payment instructions"
                value={paymentInstructions}
                onChange={(e) => setPaymentInstructions(e.target.value)}
                rows={2}
                className="rounded bg-zinc-950 border border-white/15 px-2.5 py-2 text-sm"
              />
              <textarea
                placeholder="Notes & terms"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                className="rounded bg-zinc-950 border border-white/15 px-2.5 py-2 text-sm"
              />
            </div>
          </section>

          {/* Live Preview Column */}
          <aside className="lg:col-span-5 bg-white text-zinc-900 rounded-xl p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between border-b border-zinc-200 pb-3">
              <div className="flex items-center gap-3">
                {companyLogoDataUrl && (
                  <img
                    src={companyLogoDataUrl}
                    alt="Company logo"
                    className="h-10 w-10 object-contain rounded"
                  />
                )}
                <div>
                  <h2 className="text-lg font-bold uppercase tracking-tight">
                    {docType.replace("_", " ")}
                  </h2>
                  <p className="text-xs text-zinc-500">#{number || "DRAFT"}</p>
                </div>
              </div>
              <div className="text-right text-xs text-zinc-600">
                <p>Date: {issueDate}</p>
                {dueDate && <p>Due: {dueDate}</p>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="font-semibold text-zinc-500 uppercase">From</p>
                <p className="font-semibold text-zinc-900">{invoiceDoc.supplier.name}</p>
                <p className="text-zinc-600">{invoiceDoc.supplier.address}</p>
                {supplierGstin && <p className="text-zinc-600">GSTIN/VAT: {supplierGstin}</p>}
              </div>
              <div>
                <p className="font-semibold text-zinc-500 uppercase">Bill To</p>
                <p className="font-semibold text-zinc-900">{invoiceDoc.customer.name}</p>
                <p className="text-zinc-600">{invoiceDoc.customer.address}</p>
                {customerGstin && <p className="text-zinc-600">GSTIN/VAT: {customerGstin}</p>}
              </div>
            </div>

            <div className="border-t border-b border-zinc-200 py-2 space-y-1.5 text-xs">
              {computedItems.map((it) => (
                <div key={it.id} className="flex justify-between gap-2">
                  <div>
                    <p className="font-medium text-zinc-900">{it.description || "Line item"}</p>
                    <p className="text-zinc-500">
                      {it.quantity} × {currency} {it.unitPrice}
                      {it.hsnSac ? ` · HSN/SAC ${it.hsnSac}` : ""}
                    </p>
                  </div>
                  <p className="font-semibold text-zinc-900">{it.lineTotal}</p>
                </div>
              ))}
            </div>

            <div className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-zinc-600">Subtotal</span>
                <span>{currency} {totals.subtotal}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-600">Discount</span>
                <span>-{currency} {totals.totalDiscount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-600">CGST / SGST / IGST</span>
                <span>
                  {totals.cgstTotal} / {totals.sgstTotal} / {totals.igstTotal}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-600">Shipping</span>
                <span>{currency} {totals.shippingCharges}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-600">Round-off</span>
                <span>{currency} {totals.roundOff}</span>
              </div>
              <div className="flex justify-between text-sm font-bold border-t border-zinc-300 pt-2">
                <span>Grand Total</span>
                <span>{currency} {totals.grandTotal}</span>
              </div>
            </div>

            {(paymentTerms || paymentInstructions || notes || signatureText) && (
              <div className="border-t border-zinc-200 pt-2.5 text-[11px] text-zinc-600 space-y-1">
                {paymentTerms && <p>Terms: {paymentTerms}</p>}
                {paymentInstructions && <p>Payment: {paymentInstructions}</p>}
                {notes && <p>Notes: {notes}</p>}
                {signatureText && <p className="pt-2 font-semibold text-zinc-800">Sign: {signatureText}</p>}
              </div>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
}
