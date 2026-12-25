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
