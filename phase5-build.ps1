$ErrorActionPreference = "Stop"

@"
from dataclasses import dataclass

@dataclass(frozen=True)
class ToolSpec:
    slug: str
    name: str
    category: str
    accepted_types: tuple[str, ...]
    max_file_mb: int
    max_pages: int

TOOL_REGISTRY: dict[str, ToolSpec] = {
    "merge": ToolSpec("merge", "Merge PDF", "Organize", ("application/pdf",), 50, 500),
    "split": ToolSpec("split", "Split PDF", "Organize", ("application/pdf",), 50, 500),
    "remove-pages": ToolSpec("remove-pages", "Remove Pages", "Organize", ("application/pdf",), 50, 500),
    "extract-pages": ToolSpec("extract-pages", "Extract Pages", "Organize", ("application/pdf",), 50, 500),
    "organize": ToolSpec("organize", "Organize PDF", "Organize", ("application/pdf",), 50, 500),
    "rotate": ToolSpec("rotate", "Rotate PDF", "Organize", ("application/pdf",), 50, 500),
    "scan-to-pdf": ToolSpec("scan-to-pdf", "Scan to PDF", "Organize", ("image/jpeg", "image/png", "image/webp"), 25, 100),
    "compress": ToolSpec("compress", "Compress PDF", "Optimize", ("application/pdf",), 50, 500),
    "repair-pdf": ToolSpec("repair-pdf", "Repair PDF", "Optimize", ("application/pdf",), 50, 500),
    "ocr-pdf": ToolSpec("ocr-pdf", "OCR PDF", "Optimize", ("application/pdf",), 50, 300),
    "jpg-to-pdf": ToolSpec("jpg-to-pdf", "JPG to PDF", "Convert to PDF", ("image/jpeg", "image/png"), 25, 100),
    "word-to-pdf": ToolSpec("word-to-pdf", "Word to PDF", "Convert to PDF", ("application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/msword"), 25, 200),
    "powerpoint-to-pdf": ToolSpec("powerpoint-to-pdf", "PowerPoint to PDF", "Convert to PDF", ("application/vnd.openxmlformats-officedocument.presentationml.presentation",), 50, 200),
    "excel-to-pdf": ToolSpec("excel-to-pdf", "Excel to PDF", "Convert to PDF", ("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",), 25, 200),
    "html-to-pdf": ToolSpec("html-to-pdf", "HTML to PDF", "Convert to PDF", ("text/html", "application/xhtml+xml"), 10, 100),
    "pdf-to-jpg": ToolSpec("pdf-to-jpg", "PDF to JPG", "Convert from PDF", ("application/pdf",), 50, 300),
    "pdf-to-word": ToolSpec("pdf-to-word", "PDF to Word", "Convert from PDF", ("application/pdf",), 50, 200),
    "pdf-to-excel": ToolSpec("pdf-to-excel", "PDF to Excel", "Convert from PDF", ("application/pdf",), 50, 200),
    "pdf-to-powerpoint": ToolSpec("pdf-to-powerpoint", "PDF to PowerPoint", "Convert from PDF", ("application/pdf",), 50, 200),
    "pdf-to-pdfa": ToolSpec("pdf-to-pdfa", "PDF to PDF/A", "Convert from PDF", ("application/pdf",), 50, 500),
    "page-numbers": ToolSpec("page-numbers", "Page Numbers", "Edit", ("application/pdf",), 50, 500),
    "watermark": ToolSpec("watermark", "Watermark", "Edit", ("application/pdf",), 50, 500),
    "crop": ToolSpec("crop", "Crop PDF", "Edit", ("application/pdf",), 50, 500),
    "edit-pdf": ToolSpec("edit-pdf", "Edit PDF", "Edit", ("application/pdf",), 50, 500),
    "forms": ToolSpec("forms", "PDF Forms", "Edit", ("application/pdf",), 50, 500),
}
"@ | Set-Content -Path "api\app\registry.py" -Encoding UTF8

@"
import io
from typing import Dict, Tuple
from pypdf import PdfReader, PdfWriter
from pypdf.generic import NameObject, TextStringObject

def crop_pdf(pdf_bytes: bytes, margins_pt: Tuple[float, float, float, float]) -> bytes:
    left, bottom, right, top = margins_pt
    reader = PdfReader(io.BytesIO(pdf_bytes))
    writer = PdfWriter()
    for page in reader.pages:
        box = page.mediabox
        x0 = float(box.left) + left
        y0 = float(box.bottom) + bottom
        x1 = max(x0 + 36.0, float(box.right) - right)
        y1 = max(y0 + 36.0, float(box.top) - top)
        page.cropbox.lower_left = (x0, y0)
        page.cropbox.upper_right = (x1, y1)
        writer.add_page(page)
    buf = io.BytesIO()
    writer.write(buf)
    return buf.getvalue()

def stamp_overlay_pdf(pdf_bytes: bytes, overlay_pdf_bytes: bytes) -> bytes:
    reader = PdfReader(io.BytesIO(pdf_bytes))
    overlay_reader = PdfReader(io.BytesIO(overlay_pdf_bytes))
    overlay_page = overlay_reader.pages[0]
    writer = PdfWriter()
    for page in reader.pages:
        page.merge_page(overlay_page, over=True)
        writer.add_page(page)
    buf = io.BytesIO()
    writer.write(buf)
    return buf.getvalue()

def fill_and_flatten_forms(pdf_bytes: bytes, field_values: Dict[str, str], flatten: bool = True) -> bytes:
    reader = PdfReader(io.BytesIO(pdf_bytes))
    writer = PdfWriter()
    writer.append(reader)
    for page in writer.pages:
        if field_values:
            writer.update_page_form_field_values(page, field_values)
        if flatten:
            annots = page.get("/Annots")
            if annots:
                for annot_ref in annots:
                    annot = annot_ref.get_object()
                    annot[NameObject("/Ff")] = NameObject("1")
                    annot[NameObject("/ReadOnly")] = TextStringObject("true")
    buf = io.BytesIO()
    writer.write(buf)
    return buf.getvalue()

def add_page_number_metadata_note(pdf_bytes: bytes, fmt: str = "Page {n} of {total}") -> bytes:
    reader = PdfReader(io.BytesIO(pdf_bytes))
    writer = PdfWriter()
    total = len(reader.pages)
    for idx, page in enumerate(reader.pages, start=1):
        writer.add_page(page)
    writer.add_metadata({"/Producer": f"Docnivo ({fmt.replace('{total}', str(total))})"})
    buf = io.BytesIO()
    writer.write(buf)
    return buf.getvalue()
"@ | Set-Content -Path "worker\app\phase5_ops.py" -Encoding UTF8

@"
"use client";
import { useState } from "react";

export interface EditorAction {
  id: string;
  kind: "text" | "image" | "shape" | "highlight" | "draw" | "watermark";
  page: number;
  label: string;
}

export function PdfEditorCanvas() {
  const [actions, setActions] = useState<EditorAction[]>([]);
  const [history, setHistory] = useState<EditorAction[][]>([]);

  const addAction = (kind: EditorAction["kind"], page = 1) => {
    setHistory((prev) => [...prev, actions]);
    setActions((prev) => [
      ...prev,
      { id: `${Date.now()}-${prev.length}`, kind, page, label: `${kind} on p.${page}` },
    ]);
  };

  const undo = () => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setActions(last);
      return prev.slice(0, -1);
    });
  };

  return (
    <div className="border rounded-xl p-4 bg-white space-y-3">
      <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
        Note: Adding overlays, annotations, and flattening forms is supported; editing existing PDF text in place is not promised.
      </p>
      <div className="flex flex-wrap gap-2">
        {(["text", "image", "shape", "highlight", "draw", "watermark"] as const).map((kind) => (
          <button
            key={kind}
            type="button"
            onClick={() => addAction(kind)}
            className="px-3 py-1.5 text-xs border rounded-lg bg-slate-50 hover:bg-slate-100 capitalize"
          >
            Add {kind}
          </button>
        ))}
        <button
          type="button"
          onClick={undo}
          disabled={history.length === 0}
          className="px-3 py-1.5 text-xs border rounded-lg disabled:opacity-40"
        >
          Undo
        </button>
      </div>
      <div className="text-xs text-slate-600">
        Queued edits: {actions.length === 0 ? "None" : actions.map((a) => a.label).join(", ")}
      </div>
    </div>
  );
}
"@ | Set-Content -Path "web\src\components\PdfEditorCanvas.tsx" -Encoding UTF8

@"
import io
from pypdf import PdfReader, PdfWriter
from worker.app.phase5_ops import crop_pdf, stamp_overlay_pdf

def make_pdf(pages: int = 2) -> bytes:
    w = PdfWriter()
    for _ in range(pages):
        w.add_blank_page(width=400, height=600)
    buf = io.BytesIO()
    w.write(buf)
    return buf.getvalue()

def test_crop_and_overlay():
    src = make_pdf(2)
    cropped = crop_pdf(src, (20, 20, 20, 20))
    r = PdfReader(io.BytesIO(cropped))
    assert float(r.pages[0].cropbox.right) == 380.0

    overlay = make_pdf(1)
    stamped = stamp_overlay_pdf(src, overlay)
    assert len(PdfReader(io.BytesIO(stamped)).pages) == 2
"@ | Set-Content -Path "tests\test_phase5.py" -Encoding UTF8

Write-Host "PHASE 5 FILES CREATED" -ForegroundColor Green
