import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import { zipSync } from "fflate";

export interface StudioExportOptions {
  stripMetadata?: boolean;
  watermarkText?: string;
  watermarkOpacity?: number;
  addPageNumbers?: boolean;
  pageNumberPrefix?: string;
}

export async function applyStudioTransforms(
  bytes: Uint8Array,
  opts: StudioExportOptions
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);

  if (opts.stripMetadata) {
    doc.setTitle("");
    doc.setAuthor("");
    doc.setSubject("");
    doc.setKeywords([]);
    doc.setProducer("Docnivo");
    doc.setCreator("Docnivo");
  }

  const pages = doc.getPages();
  const total = pages.length;
  const needFont = Boolean(opts.watermarkText?.trim() || opts.addPageNumbers);
  const font = needFont ? await doc.embedFont(StandardFonts.HelveticaBold) : null;

  for (let i = 0; i < total; i++) {
    const page = pages[i];
    const { width, height } = page.getSize();

    if (opts.watermarkText?.trim() && font) {
      const text = opts.watermarkText.trim();
      const size = Math.max(24, Math.min(width, height) * 0.08);
      const textWidth = font.widthOfTextAtSize(text, size);
      page.drawText(text, {
        x: (width - textWidth * 0.7) / 2,
        y: height / 2,
        size,
        font,
        color: rgb(0.55, 0.55, 0.58),
        opacity: opts.watermarkOpacity ?? 0.22,
        rotate: degrees(35),
      });
    }

    if (opts.addPageNumbers && font) {
      const prefix = opts.pageNumberPrefix?.trim() || "Page";
      const label = `${prefix} ${i + 1} of ${total}`;
      const size = 9;
      const w = font.widthOfTextAtSize(label, size);
      page.drawText(label, {
        x: (width - w) / 2,
        y: 18,
        size,
        font,
        color: rgb(0.35, 0.35, 0.4),
        opacity: 0.9,
      });
    }
  }

  return doc.save();
}

export function bundleFilesAsZip(
  entries: { name: string; data: Uint8Array }[]
): Blob {
  const map: Record<string, Uint8Array> = {};
  for (const item of entries) {
    map[item.name] = item.data;
  }
  const zipped = zipSync(map, { level: 6 });
  return new Blob([zipped], { type: "application/zip" });
}