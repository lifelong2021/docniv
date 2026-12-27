import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { zipSync } from "fflate";

export interface PacketSlotRule {
  id: string;
  label: string;
  maxKb: number;
  file: File | null;
}

export interface PacketSlotResult {
  id: string;
  label: string;
  fileName: string | null;
  sizeKb: number;
  maxKb: number;
  ok: boolean;
  reason: string;
}

export function evaluatePacketSlots(slots: PacketSlotRule[]): PacketSlotResult[] {
  return slots.map((s) => {
    if (!s.file) {
      return {
        id: s.id,
        label: s.label,
        fileName: null,
        sizeKb: 0,
        maxKb: s.maxKb,
        ok: false,
        reason: "Missing file",
      };
    }
    const sizeKb = s.file.size / 1024;
    const ok = sizeKb <= s.maxKb;
    return {
      id: s.id,
      label: s.label,
      fileName: s.file.name,
      sizeKb,
      maxKb: s.maxKb,
      ok,
      reason: ok ? "Within portal limit" : `Exceeds ${s.maxKb} KB limit`,
    };
  });
}

export async function buildCoverIndexPdf(
  title: string,
  results: PacketSlotResult[]
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595.28, 841.89]); // A4
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontReg = await doc.embedFont(StandardFonts.Helvetica);

  let y = 780;
  page.drawText(title || "Submission Packet Index", {
    x: 48,
    y,
    size: 18,
    font: fontBold,
    color: rgb(0.1, 0.1, 0.12),
  });

  y -= 24;
  page.drawText(`Generated locally via Docnivo · ${new Date().toLocaleString()}`, {
    x: 48,
    y,
    size: 10,
    font: fontReg,
    color: rgb(0.4, 0.4, 0.45),
  });

  y -= 36;
  for (const r of results) {
    const status = r.fileName ? (r.ok ? "PASS" : "OVER") : "EMPTY";
    const line = `${status.padEnd(6)} | ${r.label} | ${r.fileName ?? "-"} | ${
      r.fileName ? `${r.sizeKb.toFixed(1)}/${r.maxKb} KB` : ""
    }`;
    page.drawText(line, {
      x: 48,
      y,
      size: 10,
      font: fontReg,
      color: r.ok ? rgb(0.08, 0.45, 0.25) : rgb(0.65, 0.15, 0.15),
    });
    y -= 22;
    if (y < 80) break;
  }

  return doc.save();
}

export async function exportPacketZip(
  title: string,
  slots: PacketSlotRule[],
  includeCoverPdf = true
): Promise<Blob> {
  const results = evaluatePacketSlots(slots);
  const entries: Record<string, Uint8Array> = {};

  if (includeCoverPdf) {
    entries["00-packet-index.pdf"] = await buildCoverIndexPdf(title, results);
  }

  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    if (!slot.file) continue;
    const buf = new Uint8Array(await slot.file.arrayBuffer());
    const safeName = slot.file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    entries[`${String(i + 1).padStart(2, "0")}-${slot.id}-${safeName}`] = buf;
  }

  const zipped = zipSync(entries, { level: 6 });
  return new Blob([zipped], { type: "application/zip" });
}