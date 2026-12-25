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
