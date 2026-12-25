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
