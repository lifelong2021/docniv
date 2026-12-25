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
        writer.add_page(page)
        writer.pages[-1].merge_page(overlay_page, over=True)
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
    for page in reader.pages:
        writer.add_page(page)
    writer.add_metadata({"/Producer": f"Docnivo ({fmt.replace('{total}', str(total))})"})
    buf = io.BytesIO()
    writer.write(buf)
    return buf.getvalue()
