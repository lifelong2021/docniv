export interface ScanCleanupOptions {
  whitenShadows: number; // 0..100
  inkBoost: number;      // 0..100
}

export function cleanCanvasScan(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  opts: ScanCleanupOptions
): void {
  const img = ctx.getImageData(0, 0, width, height);
  const d = img.data;
  const shadowLift = (opts.whitenShadows / 100) * 65;
  const contrast = 1 + (opts.inkBoost / 100) * 0.9;

  for (let i = 0; i < d.length; i += 4) {
    let r = d[i] + shadowLift;
    let g = d[i + 1] + shadowLift;
    let b = d[i + 2] + shadowLift;

    r = (r - 128) * contrast + 128;
    g = (g - 128) * contrast + 128;
    b = (b - 128) * contrast + 128;

    d[i] = Math.max(0, Math.min(255, r));
    d[i + 1] = Math.max(0, Math.min(255, g));
    d[i + 2] = Math.max(0, Math.min(255, b));
  }
  ctx.putImageData(img, 0, 0);
}

export function computeAverageLuma(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): number {
  const img = ctx.getImageData(0, 0, width, height).data;
  let sum = 0;
  let count = 0;
  for (let i = 0; i < img.length; i += 16) {
    sum += 0.299 * img[i] + 0.587 * img[i + 1] + 0.114 * img[i + 2];
    count++;
  }
  return count ? sum / count : 255;
}

export function computeDHash64(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): string {
  const thumb = document.createElement("canvas");
  thumb.width = 9;
  thumb.height = 8;
  const tctx = thumb.getContext("2d");
  if (!tctx) return "";
  tctx.drawImage(ctx.canvas, 0, 0, width, height, 0, 0, 9, 8);
  const px = tctx.getImageData(0, 0, 9, 8).data;
  const gray = (x: number, y: number) => {
    const idx = (y * 9 + x) * 4;
    return 0.299 * px[idx] + 0.587 * px[idx + 1] + 0.114 * px[idx + 2];
  };
  let bits = "";
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      bits += gray(x, y) < gray(x + 1, y) ? "1" : "0";
    }
  }
  return bits;
}

export function hammingDistance(a: string, b: string): number {
  if (!a || !b || a.length !== b.length) return 64;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) diff++;
  }
  return diff;
}

export function flagPageAnomalies(
  pages: { pageIndex: number; luma: number; hash: string }[]
): { pageIndex: number; isBlank: boolean; duplicateOf: number | null }[] {
  return pages.map((p, idx) => {
    const isBlank = p.luma > 246;
    let duplicateOf: number | null = null;
    for (let prev = 0; prev < idx; prev++) {
      if (hammingDistance(p.hash, pages[prev].hash) <= 5) {
        duplicateOf = pages[prev].pageIndex;
        break;
      }
    }
    return { pageIndex: p.pageIndex, isBlank, duplicateOf };
  });
}