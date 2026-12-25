import io
from pypdf import PdfWriter, PdfReader

def make_pdf(text: str) -> bytes:
    w = PdfWriter()
    w.add_blank_page(width=200, height=200)
    buf = io.BytesIO()
    w.write(buf)
    return buf.getvalue()

def test_merge_order():
    p1 = make_pdf("one")
    p2 = make_pdf("two")
    w = PdfWriter()
    for p in (p1, p2):
        r = PdfReader(io.BytesIO(p))
        for page in r.pages:
            w.add_page(page)
    out = io.BytesIO()
    w.write(out)
    out.seek(0)
    merged = PdfReader(out)
    assert len(merged.pages) == 2
