import { PDFDocument, degrees } from "pdf-lib";

export function parsePageRanges(input: string, totalPages: number): number[] {
  const trimmed = input.trim();
  if (!trimmed) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const result = new Set<number>();
  for (const part of trimmed.split(",")) {
    const token = part.trim();
    if (!token) continue;

    if (token.includes("-")) {
      const [startRaw, endRaw] = token.split("-").map((s) => Number(s.trim()));
      if (!Number.isFinite(startRaw) || !Number.isFinite(endRaw)) continue;
      const start = Math.max(1, Math.min(startRaw, endRaw));
      const end = Math.min(totalPages, Math.max(startRaw, endRaw));
      for (let p = start; p <= end; p++) result.add(p);
    } else {
      const pageNum = Number(token);
      if (Number.isFinite(pageNum) && pageNum >= 1 && pageNum <= totalPages) {
        result.add(pageNum);
      }
    }
  }

  return Array.from(result);
}

export async function mergePdfFiles(files: File[]): Promise<Uint8Array> {
  const merged = await PDFDocument.create();

  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const doc = await PDFDocument.load(bytes);
    const pages = await merged.copyPages(doc, doc.getPageIndices());
    pages.forEach((page) => merged.addPage(page));
  }

  return merged.save();
}

export async function splitPdfByRanges(
  file: File,
  pageNumbers1Based: number[]
): Promise<Uint8Array> {
  const src = await PDFDocument.load(new Uint8Array(await file.arrayBuffer()));
  const out = await PDFDocument.create();

  const indices = pageNumbers1Based
    .map((n) => n - 1)
    .filter((idx) => idx >= 0 && idx < src.getPageCount());

  const pages = await out.copyPages(src, indices);
  pages.forEach((page) => out.addPage(page));
  return out.save();
}

export async function removePdfPages(
  file: File,
  pagesToRemove1Based: number[]
): Promise<Uint8Array> {
  const src = await PDFDocument.load(new Uint8Array(await file.arrayBuffer()));
  const removeSet = new Set(pagesToRemove1Based);
  const keepPages = Array.from({ length: src.getPageCount() }, (_, i) => i + 1).filter(
    (p) => !removeSet.has(p)
  );
  return splitPdfByRanges(file, keepPages);
}

export async function rotatePdfPages(
  file: File,
  angle: 90 | 180 | 270
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(new Uint8Array(await file.arrayBuffer()));
  doc.getPages().forEach((page) => {
    const current = page.getRotation().angle;
    page.setRotation(degrees((current + angle) % 360));
  });
  return doc.save();
}

export async function reorderPdfPages(
  file: File,
  newOrder1Based: number[]
): Promise<Uint8Array> {
  return splitPdfByRanges(file, newOrder1Based);
}

export async function imagesToPdf(files: File[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();

  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const isPng = file.type === "image/png" || file.name.toLowerCase().endsWith(".png");
    const image = isPng ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
    const page = doc.addPage([image.width, image.height]);
    page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
  }

  return doc.save();
}

export function downloadPdfBytes(bytes: Uint8Array, filename: string) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".pdf") ? filename : `${filename}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
export async function compressPdfStructural(file: File): Promise<Uint8Array> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const doc = await PDFDocument.load(bytes, { updateMetadata: false, ignoreEncryption: true });
  doc.setTitle("");
  doc.setAuthor("");
  doc.setSubject("");
  doc.setKeywords([]);
  doc.setProducer("Docnivo");
  doc.setCreator("Docnivo Client");
  return doc.save({ useObjectStreams: true });
}
/**
 * Re-renders each PDF page onto an HTML canvas at a target scale/JPEG quality
 * and rebuilds a compact PDF using pdf-lib. Great for scanned/photo-heavy PDFs.
 */
export async function compressPdfRasterized(
  file: File,
  options: { scale?: number; quality?: number } = {}
): Promise<Uint8Array> {
  const scale = options.scale ?? 1.25;
  const quality = options.quality ?? 0.6;

  const pdfjs = await import("pdfjs-dist");
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
  }

  const inputBytes = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjs.getDocument({ data: inputBytes });
  const srcPdf = await loadingTask.promise;

  const outPdf = await PDFDocument.create();

  for (let i = 1; i <= srcPdf.numPages; i++) {
    const page = await srcPdf.getPage(i);
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));

    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable.");

    await page.render({ canvasContext: ctx, viewport, canvas }).promise;

    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    const jpgBytes = Uint8Array.from(atob(dataUrl.split(",")[1]), (c) =>
      c.charCodeAt(0)
    );
    const embedded = await outPdf.embedJpg(jpgBytes);

    const outPage = outPdf.addPage([viewport.width / scale, viewport.height / scale]);
    outPage.drawImage(embedded, {
      x: 0,
      y: 0,
      width: viewport.width / scale,
      height: viewport.height / scale,
    });
  }

  return await outPdf.save({ useObjectStreams: true });
}