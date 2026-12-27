import { PDFDocument } from "pdf-lib";

export interface DocnivoPipelineRecipe {
  name: string;
  tool: string;
  targetKb?: number;
  stripMetadata: boolean;
  addPageNumbers: boolean;
  watermarkText?: string;
  flattenRaster: boolean;
  whitenShadows: number;
  inkBoost: number;
}

export const DEFAULT_RECIPE: DocnivoPipelineRecipe = {
  name: "Portal Clean 200KB",
  tool: "compress",
  targetKb: 200,
  stripMetadata: true,
  addPageNumbers: false,
  watermarkText: "",
  flattenRaster: false,
  whitenShadows: 20,
  inkBoost: 15,
};

export function encodeRecipeToParam(recipe: DocnivoPipelineRecipe): string {
  const json = JSON.stringify(recipe);
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return encodeURIComponent(btoa(bin));
}

export function decodeRecipeFromParam(param: string): DocnivoPipelineRecipe | null {
  try {
    const bin = atob(decodeURIComponent(param));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Partial<DocnivoPipelineRecipe>;
    return { ...DEFAULT_RECIPE, ...parsed };
  } catch {
    return null;
  }
}

export function exportRecipeJson(recipe: DocnivoPipelineRecipe): string {
  return JSON.stringify(recipe, null, 2);
}

export function importRecipeJson(rawJson: string): DocnivoPipelineRecipe | null {
  try {
    const parsed = JSON.parse(rawJson) as Partial<DocnivoPipelineRecipe>;
    if (!parsed || typeof parsed !== "object") return null;
    return { ...DEFAULT_RECIPE, ...parsed };
  } catch {
    return null;
  }
}

export async function buildRasterFlattenedPdf(
  pageJpegs: { bytes: Uint8Array; width: number; height: number }[]
): Promise<Uint8Array> {
  const outDoc = await PDFDocument.create();
  for (const item of pageJpegs) {
    const img = await outDoc.embedJpg(item.bytes);
    const page = outDoc.addPage([item.width, item.height]);
    page.drawImage(img, { x: 0, y: 0, width: item.width, height: item.height });
  }
  return outDoc.save();
}