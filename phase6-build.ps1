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
    "unlock": ToolSpec("unlock", "Unlock PDF", "Security", ("application/pdf",), 50, 500),
    "protect": ToolSpec("protect", "Protect PDF", "Security", ("application/pdf",), 50, 500),
    "sign": ToolSpec("sign", "Sign PDF", "Security", ("application/pdf",), 50, 500),
    "redact": ToolSpec("redact", "Redact PDF", "Security", ("application/pdf",), 50, 500),
    "compare": ToolSpec("compare", "Compare PDF", "Security", ("application/pdf",), 50, 500),
}
"@ | Set-Content -Path "api\app\registry.py" -Encoding UTF8

@"
import difflib
import io
import shutil
import subprocess
from typing import Dict, List, Tuple
from pypdf import PdfReader, PdfWriter

SIGNATURE_DISCLAIMER = (
    "Visual signature only (placed image/text/draw). "
    "This is NOT a certificate-based digital signature."
)

def protect_pdf_qpdf(input_path: str, output_path: str, password: str) -> str:
    if not password:
        raise ValueError("Password is required.")
    qpdf = shutil.which("qpdf")
    if not qpdf:
        raise RuntimeError("qpdf binary not found in PATH.")
    subprocess.run(
        [qpdf, "--encrypt", password, password, "256", "--", input_path, output_path],
        check=True,
        timeout=90,
    )
    return output_path

def unlock_pdf_pypdf(pdf_bytes: bytes, password: str) -> bytes:
    if not password:
        raise ValueError("Password is required to unlock PDF.")
    reader = PdfReader(io.BytesIO(pdf_bytes))
    if reader.is_encrypted:
        ok = reader.decrypt(password)
        if not ok:
            raise ValueError("Incorrect password.")
    writer = PdfWriter()
    for page in reader.pages:
        writer.add_page(page)
    buf = io.BytesIO()
    writer.write(buf)
    return buf.getvalue()

def apply_visual_signature_note(pdf_bytes: bytes, signer_label: str) -> dict:
    reader = PdfReader(io.BytesIO(pdf_bytes))
    return {
        "pages": len(reader.pages),
        "signer_label": signer_label[:120],
        "signature_type": "visual_only",
        "disclaimer": SIGNATURE_DISCLAIMER,
    }

def redact_pdf_pymupdf(pdf_bytes: bytes, redactions: List[Tuple[int, Tuple[float, float, float, float]]]) -> bytes:
    import fitz
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    try:
        for page_idx, rect in redactions:
            if 0 <= page_idx < len(doc):
                page = doc[page_idx]
                page.add_redact_annot(fitz.Rect(*rect), fill=(0, 0, 0))
                page.apply_redactions(images=fitz.PDF_REDACT_IMAGE_PIXELS)
        doc.set_metadata({})
        return doc.tobytes(garbage=4, deflate=True)
    finally:
        doc.close()

def compare_pdf_text(pdf_a: bytes, pdf_b: bytes) -> Dict[str, object]:
    ra = PdfReader(io.BytesIO(pdf_a))
    rb = PdfReader(io.BytesIO(pdf_b))
    max_pages = max(len(ra.pages), len(rb.pages))
    diffs = []
    for i in range(max_pages):
        ta = (ra.pages[i].extract_text() or "").splitlines() if i < len(ra.pages) else []
        tb = (rb.pages[i].extract_text() or "").splitlines() if i < len(rb.pages) else []
        if ta != tb:
            diffs.append({
                "page": i + 1,
                "unified_diff": list(difflib.unified_diff(ta, tb, lineterm="")),
            })
    return {"pages_a": len(ra.pages), "pages_b": len(rb.pages), "page_diffs": diffs}
"@ | Set-Content -Path "worker\app\phase6_ops.py" -Encoding UTF8

@"
import io
import pytest
from pypdf import PdfReader, PdfWriter
from worker.app.phase6_ops import (
    SIGNATURE_DISCLAIMER,
    apply_visual_signature_note,
    compare_pdf_text,
    redact_pdf_pymupdf,
    unlock_pdf_pypdf,
)

def make_pdf(pages: int = 1) -> bytes:
    w = PdfWriter()
    for _ in range(pages):
        w.add_blank_page(width=300, height=400)
    buf = io.BytesIO()
    w.write(buf)
    return buf.getvalue()

def test_signature_disclaimer_and_compare():
    p1 = make_pdf(1)
    p2 = make_pdf(2)
    note = apply_visual_signature_note(p1, "Reviewer")
    assert "NOT a certificate-based digital signature" in SIGNATURE_DISCLAIMER
    assert note["signature_type"] == "visual_only"
    cmp = compare_pdf_text(p1, p2)
    assert cmp["pages_a"] == 1 and cmp["pages_b"] == 2

def test_unlock_requires_password():
    with pytest.raises(ValueError):
        unlock_pdf_pypdf(make_pdf(1), "")

def test_redact_removes_text_when_pymupdf_installed():
    fitz = pytest.importorskip("fitz")
    doc = fitz.open()
    page = doc.new_page(width=300, height=400)
    page.insert_text((50, 100), "CONFIDENTIAL_SECRET")
    src = doc.tobytes()
    doc.close()

    redacted = redact_pdf_pymupdf(src, [(0, (40, 80, 240, 120))])
    out_doc = fitz.open(stream=redacted, filetype="pdf")
    try:
        assert "CONFIDENTIAL_SECRET" not in out_doc[0].get_text()
        assert out_doc.metadata == {}
    finally:
        out_doc.close()
"@ | Set-Content -Path "tests\test_phase6.py" -Encoding UTF8

Write-Host "PHASE 6 FILES CREATED" -ForegroundColor Green
