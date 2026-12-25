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
