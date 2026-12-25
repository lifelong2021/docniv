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
