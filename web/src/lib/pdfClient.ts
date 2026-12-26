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
    pdfjs.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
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
export async function getPdfPageCount(file: File): Promise<number> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const pdf = await PDFDocument.load(bytes, { ignoreEncryption: true });
  return pdf.getPageCount();
}

export interface CompressTargetResult {
  bytes: Uint8Array;
  originalBytes: number;
  outputBytes: number;
  modeUsed: "structural" | "raster-auto" | "raster-target" | "original-kept";
}

export async function compressPdfToTarget(
  file: File,
  options: {
    mode?: "auto" | "structural" | "scan";
    targetBytes?: number | null;
  } = {}
): Promise<CompressTargetResult & { note?: string }> {
  const originalBytes = file.size;
  const mode = options.mode ?? "auto";
  const targetBytes =
    options.targetBytes && options.targetBytes > 0
      ? Math.min(options.targetBytes, originalBytes)
      : null;

  let structuralBytes: Uint8Array | null = null;
  try {
    structuralBytes = await compressPdfStructural(file);
  } catch {
    structuralBytes = null;
  }

  if (mode === "structural") {
    if (structuralBytes && structuralBytes.byteLength < originalBytes) {
      return {
        bytes: structuralBytes,
        originalBytes,
        outputBytes: structuralBytes.byteLength,
        modeUsed: "structural",
      };
    }
    return {
      bytes: new Uint8Array(await file.arrayBuffer()),
      originalBytes,
      outputBytes: originalBytes,
      modeUsed: "original-kept",
      note: "Already near structural minimum",
    };
  }

  if (
    mode === "auto" &&
    targetBytes &&
    structuralBytes &&
    structuralBytes.byteLength <= targetBytes &&
    structuralBytes.byteLength >= targetBytes * 0.75
  ) {
    return {
      bytes: structuralBytes,
      originalBytes,
      outputBytes: structuralBytes.byteLength,
      modeUsed: "structural",
      note: "Preserved sharp vector text",
    };
  }

  const qualityLadder: Array<{ scale: number; quality: number }> = [
    { scale: 1.5, quality: 0.9 },
    { scale: 1.35, quality: 0.85 },
    { scale: 1.25, quality: 0.8 },
    { scale: 1.15, quality: 0.74 },
    { scale: 1.05, quality: 0.68 },
    { scale: 1.0, quality: 0.62 },
    { scale: 0.95, quality: 0.56 },
    { scale: 0.9, quality: 0.5 },
    { scale: 0.85, quality: 0.45 },
    { scale: 0.78, quality: 0.4 },
  ];

  if (targetBytes) {
    let low = 0;
    let high = qualityLadder.length - 1;
    let bestFitting: { bytes: Uint8Array; cfg: { scale: number; quality: number } } | null = null;
    let smallestOvershoot: { bytes: Uint8Array; cfg: { scale: number; quality: number } } | null = null;
    let lastRasterError = "";

    const cache = new Map<number, Uint8Array | null>();
    const evalIdx = async (idx: number): Promise<Uint8Array | null> => {
      if (cache.has(idx)) return cache.get(idx) ?? null;
      try {
        const out = await compressPdfRasterized(file, qualityLadder[idx]);
        cache.set(idx, out);
        return out;
      } catch (err) {
        lastRasterError = err instanceof Error ? err.message : "raster failed";
        cache.set(idx, null);
        return null;
      }
    };

    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const candidate = await evalIdx(mid);
      if (!candidate) {
        low = mid + 1;
        continue;
      }

      if (candidate.byteLength <= targetBytes) {
        if (!bestFitting || candidate.byteLength > bestFitting.bytes.byteLength) {
          bestFitting = { bytes: candidate, cfg: qualityLadder[mid] };
        }
        high = mid - 1;
      } else {
        if (!smallestOvershoot || candidate.byteLength < smallestOvershoot.bytes.byteLength) {
          smallestOvershoot = { bytes: candidate, cfg: qualityLadder[mid] };
        }
        low = mid + 1;
      }
    }

    if (bestFitting) {
      const ratio = Math.round((bestFitting.bytes.byteLength / targetBytes) * 100);
      return {
        bytes: bestFitting.bytes,
        originalBytes,
        outputBytes: bestFitting.bytes.byteLength,
        modeUsed: "raster-target",
        note: `Quality ${Math.round(bestFitting.cfg.quality * 100)}% @ ${bestFitting.cfg.scale}x (${ratio}% of target)`,
      };
    }

    if (smallestOvershoot && smallestOvershoot.bytes.byteLength < originalBytes) {
      return {
        bytes: smallestOvershoot.bytes,
        originalBytes,
        outputBytes: smallestOvershoot.bytes.byteLength,
        modeUsed: "raster-target",
        note: "Target floor hit; kept best readable quality",
      };
    }

    if (structuralBytes && structuralBytes.byteLength < originalBytes) {
      return {
        bytes: structuralBytes,
        originalBytes,
        outputBytes: structuralBytes.byteLength,
        modeUsed: "structural",
        note: lastRasterError ? `Raster error: ${lastRasterError.slice(0, 50)}` : undefined,
      };
    }
  } else {
    const autoLadder = [
      { scale: 1.25, quality: 0.78 },
      { scale: 1.05, quality: 0.65 },
    ];
    for (const cfg of autoLadder) {
      try {
        const rasterBytes = await compressPdfRasterized(file, cfg);
        if (rasterBytes.byteLength < originalBytes) {
          const desiredFloor = originalBytes * 0.45;
          if (rasterBytes.byteLength >= desiredFloor || cfg === autoLadder[autoLadder.length - 1]) {
            return {
              bytes: rasterBytes,
              originalBytes,
              outputBytes: rasterBytes.byteLength,
              modeUsed: "raster-auto",
              note: `Balanced ${Math.round(cfg.quality * 100)}% quality`,
            };
          }
        }
      } catch {
        // Try next candidate
      }
    }
    if (structuralBytes && structuralBytes.byteLength < originalBytes) {
      return {
        bytes: structuralBytes,
        originalBytes,
        outputBytes: structuralBytes.byteLength,
        modeUsed: "structural",
      };
    }
  }

  const fallbackBytes = new Uint8Array(await file.arrayBuffer());
  return {
    bytes: fallbackBytes,
    originalBytes,
    outputBytes: fallbackBytes.byteLength,
    modeUsed: "original-kept",
    note: "PDF already near minimum size",
  };
}
