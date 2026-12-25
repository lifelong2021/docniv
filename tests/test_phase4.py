import io
from pypdf import PdfWriter
from worker.app.phase4_ops import needs_ocr_first

def test_needs_ocr_on_blank_pdf():
    w = PdfWriter()
    w.add_blank_page(width=200, height=200)
    buf = io.BytesIO()
    w.write(buf)
    assert needs_ocr_first(buf.getvalue()) is True
