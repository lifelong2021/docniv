export interface SignOptions {
  signerName: string;
  companyName: string;
  date: string;
  includeDate: boolean;
  page: number;
  xPct: number;
  yPct: number;
  widthPct: number;
  signatureDataUrl?: string;
}

export interface CropMarginsPt {
  left: number;
  bottom: number;
  right: number;
  top: number;
}

export interface CropOptions {
  scope: "all" | "selected";
  pages: number[];
  unit: "pt" | "mm" | "pct";
  marginsPt: CropMarginsPt;
}

export type EditorOp =
  | {
      id: string;
      type: "text";
      page: number;
      xPct: number;
      yPct: number;
      text: string;
      fontSize: number;
      color: string;
    }
  | {
      id: string;
      type: "whiteout";
      page: number;
      xPct: number;
      yPct: number;
      widthPct: number;
      heightPct: number;
    }
  | {
      id: string;
      type: "highlight";
      page: number;
      xPct: number;
      yPct: number;
      widthPct: number;
      heightPct: number;
      color: string;
    }
  | {
      id: string;
      type: "stamp";
      page: number;
      xPct: number;
      yPct: number;
      widthPct: number;
      label: string;
      companyName: string;
      date: string;
      imageDataUrl?: string;
    };

export function clamp01(v: number): number {
  if (Number.isNaN(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

export function unitToPt(value: number, unit: "pt" | "mm" | "pct", pagePt: number): number {
  const safe = Number.isFinite(value) ? Math.max(0, value) : 0;
  if (unit === "mm") return (safe * 72) / 25.4;
  if (unit === "pct") return (safe / 100) * pagePt;
  return safe;
}

export function flipYToPdfPt(yTopPct: number, boxHeightPct: number, pageHeightPt: number): number {
  const bottomPct = clamp01(1 - yTopPct - boxHeightPct);
  return bottomPct * pageHeightPt;
}