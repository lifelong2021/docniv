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
}
"@ | Set-Content -Path "api\app\registry.py" -Encoding UTF8

@"
import io
import os
import shutil
import subprocess
import tempfile
import zipfile
from pypdf import PdfReader

def needs_ocr_first(pdf_bytes: bytes, min_chars_per_page: int = 15) -> bool:
    reader = PdfReader(io.BytesIO(pdf_bytes))
    if not reader.pages:
        return True
    total_chars = sum(len((page.extract_text() or "").strip()) for page in reader.pages)
    return (total_chars / len(reader.pages)) < min_chars_per_page

def pdf_to_jpg_zip(input_pdf: str, dpi: int = 150) -> bytes:
    pdftoppm = shutil.which("pdftoppm")
    if not pdftoppm:
        raise RuntimeError("Poppler pdftoppm not found in PATH.")
    with tempfile.TemporaryDirectory() as tmpdir:
        prefix = os.path.join(tmpdir, "page")
        subprocess.run([pdftoppm, "-jpeg", "-r", str(dpi), input_pdf, prefix], check=True, timeout=120)
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            for fname in sorted(os.listdir(tmpdir)):
                if fname.lower().endswith(".jpg"):
                    zf.write(os.path.join(tmpdir, fname), arcname=fname)
        return buf.getvalue()

def pdf_to_docx(input_pdf: str, output_docx: str) -> str:
    from pdf2docx import Converter
    cv = Converter(input_pdf)
    try:
        cv.convert(output_docx)
    finally:
        cv.close()
    return output_docx

def pdf_to_xlsx(input_pdf: str, output_xlsx: str) -> str:
    import pdfplumber
    from openpyxl import Workbook
    wb = Workbook()
    ws = wb.active
    ws.title = "Extracted"
    with pdfplumber.open(input_pdf) as pdf:
        for p_idx, page in enumerate(pdf.pages, start=1):
            tables = page.extract_tables() or []
            if tables:
                for table in tables:
                    for row in table:
                        ws.append([cell or "" for cell in row])
                    ws.append([])
            else:
                lines = (page.extract_text() or "").splitlines()
                ws.append([f"Page {p_idx}"])
                for line in lines:
                    ws.append([line])
    wb.save(output_xlsx)
    return output_xlsx

def pdf_to_pptx_images(input_pdf: str, output_pptx: str, dpi: int = 150) -> str:
    pdftoppm = shutil.which("pdftoppm")
    if not pdftoppm:
        raise RuntimeError("Poppler pdftoppm not found in PATH.")
    from pptx import Presentation
    from pptx.util import Inches
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank_layout = prs.slide_layouts[6]
    with tempfile.TemporaryDirectory() as tmpdir:
        prefix = os.path.join(tmpdir, "slide")
        subprocess.run([pdftoppm, "-png", "-r", str(dpi), input_pdf, prefix], check=True, timeout=120)
        for fname in sorted(os.listdir(tmpdir)):
            if not fname.lower().endswith(".png"):
                continue
            slide = prs.slides.add_slide(blank_layout)
            slide.shapes.add_picture(os.path.join(tmpdir, fname), Inches(0), Inches(0.35), width=Inches(13.333))
            note_box = slide.shapes.add_textbox(Inches(0.3), Inches(0.05), Inches(12.7), Inches(0.3))
            note_box.text_frame.text = "Non-editable page image exported by Docnivo"
    prs.save(output_pptx)
    return output_pptx

def pdf_to_pdfa_and_validate(input_pdf: str, output_pdfa: str) -> dict:
    gs = shutil.which("gs") or shutil.which("gswin64c")
    if not gs:
        raise RuntimeError("Ghostscript not found in PATH.")
    subprocess.run(
        [
            gs, "-dPDFA=2", "-dNOOUTERSAVE", "-sProcessColorModel=DeviceRGB",
            "-sDEVICE=pdfwrite", "-dPDFACompatibilityPolicy=1",
            "-dNOPAUSE", "-dQUIET", "-dBATCH", f"-sOutputFile={output_pdfa}", input_pdf,
        ],
        check=True, timeout=120,
    )
    verapdf = shutil.which("verapdf")
    compliant = None
    if verapdf:
        res = subprocess.run([verapdf, "--format", "text", output_pdfa], capture_output=True, text=True, timeout=120)
        compliant = "compliant" in (res.stdout or "").lower()
    return {"output_pdfa": output_pdfa, "verapdf_compliant": compliant}

def repair_pdf(input_pdf: str, output_pdf: str) -> str:
    qpdf = shutil.which("qpdf")
    if qpdf:
        res = subprocess.run([qpdf, "--linearize", input_pdf, output_pdf], capture_output=True, timeout=90)
        if res.returncode == 0 and os.path.exists(output_pdf):
            return output_pdf
    gs = shutil.which("gs") or shutil.which("gswin64c")
    if not gs:
        raise RuntimeError("Neither qpdf nor Ghostscript is available for repair.")
    subprocess.run(
        [gs, "-o", output_pdf, "-sDEVICE=pdfwrite", "-dNOPAUSE", "-dQUIET", "-dBATCH", input_pdf],
        check=True, timeout=120,
    )
    return output_pdf

def ocr_pdf_multilang(input_pdf: str, output_pdf: str, languages: str = "eng+hin+guj") -> str:
    ocrmypdf = shutil.which("ocrmypdf")
    if not ocrmypdf:
        raise RuntimeError("OCRmyPDF not found in PATH.")
    subprocess.run(
        [ocrmypdf, "--skip-text", "--rotate-pages", "--deskew", "-l", languages, input_pdf, output_pdf],
        check=True, timeout=300,
    )
    return output_pdf
"@ | Set-Content -Path "worker\app\phase4_ops.py" -Encoding UTF8

@"
import io
from pypdf import PdfWriter
from worker.app.phase4_ops import needs_ocr_first

def test_needs_ocr_on_blank_pdf():
    w = PdfWriter()
    w.add_blank_page(width=200, height=200)
    buf = io.BytesIO()
    w.write(buf)
    assert needs_ocr_first(buf.getvalue()) is True
"@ | Set-Content -Path "tests\test_phase4.py" -Encoding UTF8

Write-Host "PHASE 4 FILES CREATED" -ForegroundColor Green
