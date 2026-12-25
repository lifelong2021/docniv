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
}
"@ | Set-Content -Path "api\app\registry.py" -Encoding UTF8

@"
import io
import os
import shutil
import subprocess
import zipfile
from typing import Iterable, List, Sequence
from pypdf import PdfReader, PdfWriter

def parse_page_ranges(ranges_expr: str, total_pages: int) -> List[List[int]]:
    if not ranges_expr or ranges_expr.strip().lower() == "each":
        return [[i] for i in range(total_pages)]
    groups: List[List[int]] = []
    for part in ranges_expr.split(","):
        part = part.strip()
        if not part:
            continue
        if "-" in part:
            start_s, end_s = part.split("-", 1)
            start = max(1, int(start_s))
            end = min(total_pages, int(end_s))
            if start <= end:
                groups.append(list(range(start - 1, end)))
        else:
            page_idx = int(part) - 1
            if 0 <= page_idx < total_pages:
                groups.append([page_idx])
    if not groups:
        raise ValueError("No valid page ranges provided.")
    return groups

def split_pdf_to_zip(pdf_bytes: bytes, ranges_expr: str) -> bytes:
    reader = PdfReader(io.BytesIO(pdf_bytes))
    groups = parse_page_ranges(ranges_expr, len(reader.pages))
    out_zip = io.BytesIO()
    with zipfile.ZipFile(out_zip, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for idx, pages in enumerate(groups, start=1):
            writer = PdfWriter()
            for p in pages:
                writer.add_page(reader.pages[p])
            buf = io.BytesIO()
            writer.write(buf)
            zf.writestr(f"docnivo-part-{idx}.pdf", buf.getvalue())
    return out_zip.getvalue()

def remove_pages(pdf_bytes: bytes, pages_to_remove: Sequence[int]) -> bytes:
    remove_set = set(pages_to_remove)
    reader = PdfReader(io.BytesIO(pdf_bytes))
    writer = PdfWriter()
    for idx, page in enumerate(reader.pages):
        if idx not in remove_set:
            writer.add_page(page)
    buf = io.BytesIO()
    writer.write(buf)
    return buf.getvalue()

def extract_pages(pdf_bytes: bytes, pages_to_keep: Sequence[int]) -> bytes:
    reader = PdfReader(io.BytesIO(pdf_bytes))
    writer = PdfWriter()
    for idx in pages_to_keep:
        if 0 <= idx < len(reader.pages):
            writer.add_page(reader.pages[idx])
    buf = io.BytesIO()
    writer.write(buf)
    return buf.getvalue()

def organize_pdf(pdf_bytes: bytes, order: Sequence[int], rotations: Sequence[int]) -> bytes:
    reader = PdfReader(io.BytesIO(pdf_bytes))
    writer = PdfWriter()
    for pos, page_idx in enumerate(order):
        if 0 <= page_idx < len(reader.pages):
            page = reader.pages[page_idx]
            deg = rotations[pos] if pos < len(rotations) else 0
            if deg % 360 != 0:
                page.rotate(deg % 360)
            writer.add_page(page)
    buf = io.BytesIO()
    writer.write(buf)
    return buf.getvalue()

def rotate_pdf(pdf_bytes: bytes, degrees: int) -> bytes:
    reader = PdfReader(io.BytesIO(pdf_bytes))
    writer = PdfWriter()
    deg = degrees % 360
    for page in reader.pages:
        if deg != 0:
            page.rotate(deg)
        writer.add_page(page)
    buf = io.BytesIO()
    writer.write(buf)
    return buf.getvalue()

def images_to_pdf_bytes(image_paths: Iterable[str]) -> bytes:
    import img2pdf
    paths = list(image_paths)
    return img2pdf.convert(paths)

def compress_pdf_with_ghostscript(input_path: str, output_path: str, level: str = "medium") -> dict:
    preset_map = {"low": "/printer", "medium": "/ebook", "high": "/screen"}
    pdf_settings = preset_map.get(level, "/ebook")
    gs_bin = shutil.which("gs") or shutil.which("gswin64c")
    if not gs_bin:
        raise RuntimeError("Ghostscript binary (gs / gswin64c) not found in PATH.")
    cmd = [
        gs_bin,
        "-sDEVICE=pdfwrite",
        "-dCompatibilityLevel=1.4",
        f"-dPDFSETTINGS={pdf_settings}",
        "-dNOPAUSE",
        "-dQUIET",
        "-dBATCH",
        f"-sOutputFile={output_path}",
        input_path,
    ]
    subprocess.run(cmd, check=True, timeout=120)
    orig_size = os.path.getsize(input_path)
    new_size = os.path.getsize(output_path)
    saved_bytes = max(0, orig_size - new_size)
    return {"original_bytes": orig_size, "compressed_bytes": new_size, "saved_bytes": saved_bytes}
"@ | Set-Content -Path "worker\app\phase2_ops.py" -Encoding UTF8

@"
"use client";

export interface PageItem {
  index: number;
  rotation: number;
  label: string;
}

interface PageThumbnailsProps {
  pages: PageItem[];
  onRotate: (pos: number) => void;
  onRemove: (pos: number) => void;
  onMove: (pos: number, delta: number) => void;
}

export function PageThumbnails({ pages, onRotate, onRemove, onMove }: PageThumbnailsProps) {
  if (pages.length === 0) return null;
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {pages.map((p, pos) => (
        <div key={`${p.index}-${pos}`} className="border rounded-lg p-3 bg-slate-50 flex flex-col justify-between gap-2">
          <div className="text-xs font-medium text-slate-700">
            {p.label} <span className="text-slate-400">({p.rotation}deg)</span>
          </div>
          <div className="flex flex-wrap gap-1">
            <button type="button" onClick={() => onMove(pos, -1)} className="px-2 py-0.5 text-xs border rounded bg-white">Prev</button>
            <button type="button" onClick={() => onMove(pos, 1)} className="px-2 py-0.5 text-xs border rounded bg-white">Next</button>
            <button type="button" onClick={() => onRotate(pos)} className="px-2 py-0.5 text-xs border rounded bg-white">Rotate</button>
            <button type="button" onClick={() => onRemove(pos)} className="px-2 py-0.5 text-xs border rounded bg-white text-red-600">Remove</button>
          </div>
        </div>
      ))}
    </div>
  );
}
"@ | Set-Content -Path "web\src\components\PageThumbnails.tsx" -Encoding UTF8

@"
import io
import zipfile
from pypdf import PdfReader, PdfWriter
from worker.app.phase2_ops import (
    extract_pages,
    organize_pdf,
    parse_page_ranges,
    remove_pages,
    rotate_pdf,
    split_pdf_to_zip,
)

def make_pdf(page_count: int) -> bytes:
    writer = PdfWriter()
    for _ in range(page_count):
        writer.add_blank_page(width=200, height=200)
    buf = io.BytesIO()
    writer.write(buf)
    return buf.getvalue()

def test_split_remove_extract_organize_rotate():
    src = make_pdf(4)
    assert len(parse_page_ranges("1-2,3-4", 4)) == 2

    zip_bytes = split_pdf_to_zip(src, "1-2,3-4")
    with zipfile.ZipFile(io.BytesIO(zip_bytes)) as zf:
        assert len(zf.namelist()) == 2

    removed = remove_pages(src, [1])
    assert len(PdfReader(io.BytesIO(removed)).pages) == 3

    extracted = extract_pages(src, [0, 3])
    assert len(PdfReader(io.BytesIO(extracted)).pages) == 2

    organized = organize_pdf(src, [3, 0, 1], [90, 0, 180])
    org_reader = PdfReader(io.BytesIO(organized))
    assert len(org_reader.pages) == 3
    assert org_reader.pages[0].get("/Rotate") == 90

    rotated = rotate_pdf(src, 270)
    rot_reader = PdfReader(io.BytesIO(rotated))
    assert rot_reader.pages[0].get("/Rotate") == 270
"@ | Set-Content -Path "tests\test_phase2.py" -Encoding UTF8

Write-Host "PHASE 2 FILES CREATED" -ForegroundColor Green
