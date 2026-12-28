import io
import json
import os
import tempfile
import uuid
from datetime import datetime, timedelta, timezone
import boto3
from pypdf import PdfReader, PdfWriter
from sqlalchemy import create_engine, Column, String, DateTime, Text
from sqlalchemy.orm import declarative_base, sessionmaker
from .celery_app import celery_app

from .phase2_ops import (
    split_pdf_to_zip,
    remove_pages,
    extract_pages,
    organize_pdf,
    rotate_pdf,
    images_to_pdf_bytes,
    compress_pdf_with_ghostscript,
)
from .phase3_ops import (
    jpg_to_pdf_bytes,
    libreoffice_to_pdf,
    html_url_to_pdf_bytes,
)
from .phase4_ops import (
    pdf_to_jpg_zip,
    pdf_to_docx,
    pdf_to_xlsx,
    pdf_to_pptx_images,
    pdf_to_pdfa_and_validate,
    repair_pdf,
    ocr_pdf_multilang,
)
from .phase5_ops import (
    crop_pdf,
    stamp_overlay_pdf,
    fill_and_flatten_forms,
    add_page_number_metadata_note,
)
from .phase6_ops import (
    protect_pdf_qpdf,
    unlock_pdf_pypdf,
    apply_visual_signature_note,
    redact_pdf_pymupdf,
    compare_pdf_text,
)

from pathlib import Path
DATABASE_URL = os.getenv("DATABASE_URL", "postgresql+psycopg2://docnivo:docnivo_password@postgres:5432/docnivo")
engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
Base = declarative_base()

class Job(Base):
    __tablename__ = "jobs"
    id = Column(String(64), primary_key=True)
    tool_slug = Column(String(64), nullable=False)
    status = Column(String(32), nullable=False, default="queued")
    input_keys = Column(Text, nullable=False)
    output_key = Column(String(256), nullable=True)
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

def get_s3():
    return boto3.client(
        "s3",
        endpoint_url=os.getenv("S3_ENDPOINT", "http://minio:9000"),
        aws_access_key_id=os.getenv("S3_ACCESS_KEY", "docnivo_admin"),
        aws_secret_access_key=os.getenv("S3_SECRET_KEY", "docnivo_secret_password"),
        region_name="us-east-1",
    )

def _merge_pdfs(local_files):
    writer = PdfWriter()
    for p in local_files:
        writer.append(p)
    buf = io.BytesIO()
    writer.write(buf)
    return buf.getvalue()

def _build_watermark_overlay_bytes(page_w: float, page_h: float, text: str = "DOCNIVO") -> bytes:
    try:
        from reportlab.pdfgen import canvas
        buf = io.BytesIO()
        c = canvas.Canvas(buf, pagesize=(page_w, page_h))
        c.saveState()
        c.setFillColorRGB(0.65, 0.72, 0.85)
        c.setFont("Helvetica-Bold", 36)
        c.translate(page_w / 2.0, page_h / 2.0)
        c.rotate(35)
        c.drawCentredString(0, 0, text[:32])
        c.restoreState()
        c.save()
        return buf.getvalue()
    except Exception:
        return b""

def _dispatch_tool(slug: str, local_files: list, tmpdir: str):
    slug = (slug or "").strip().lower()
    first = local_files[0]
    first_bytes = Path(first).read_bytes()

    if slug == "merge":
        return _merge_pdfs(local_files), "application/pdf", "pdf"

    if slug == "split":
        total = len(PdfReader(first).pages)
        expr = f"1-{total}" if total > 0 else "1"
        return split_pdf_to_zip(first_bytes, expr), "application/zip", "zip"

    if slug == "remove-pages":
        reader = PdfReader(first)
        rem = [len(reader.pages)] if len(reader.pages) > 1 else []
        return remove_pages(first_bytes, rem), "application/pdf", "pdf"

    if slug == "extract-pages":
        reader = PdfReader(first)
        keep = list(range(1, len(reader.pages) + 1))
        return extract_pages(first_bytes, keep), "application/pdf", "pdf"

    if slug in ("organize", "organize-pdf"):
        reader = PdfReader(first)
        order = list(range(len(reader.pages)))
        rots = [0] * len(reader.pages)
        return organize_pdf(first_bytes, order, rots), "application/pdf", "pdf"

    if slug == "rotate":
        return rotate_pdf(first_bytes, 90), "application/pdf", "pdf"

    if slug == "compress":
        out = os.path.join(tmpdir, "compressed.pdf")
        compress_pdf_with_ghostscript(first, out, "ebook")
        return Path(out).read_bytes(), "application/pdf", "pdf"

    if slug in ("jpg-to-pdf", "png-to-pdf", "scan-to-pdf"):
        if slug == "jpg-to-pdf":
            data = jpg_to_pdf_bytes(local_files, "A4", 18.0, False)
        else:
            data = images_to_pdf_bytes(local_files)
        return data, "application/pdf", "pdf"

    if slug in ("word-to-pdf", "excel-to-pdf", "ppt-to-pdf", "powerpoint-to-pdf"):
        out_dir = os.path.join(tmpdir, "lo_out")
        os.makedirs(out_dir, exist_ok=True)
        out_pdf = libreoffice_to_pdf(first, out_dir, 90)
        return Path(out_pdf).read_bytes(), "application/pdf", "pdf"

    if slug == "html-to-pdf":
        raw_txt = Path(first).read_text(encoding="utf-8", errors="ignore").strip()
        if raw_txt.startswith(("http://", "https://")):
            data = html_url_to_pdf_bytes(raw_txt, 30000)
            return data, "application/pdf", "pdf"
        raise ValueError("html-to-pdf requires a public http(s) URL in the input")

    if slug in ("pdf-to-jpg", "pdf-to-png"):
        return pdf_to_jpg_zip(first, 150), "application/zip", "zip"

    if slug == "pdf-to-word":
        out = os.path.join(tmpdir, "converted.docx")
        pdf_to_docx(first, out)
        return Path(out).read_bytes(), "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "docx"

    if slug == "pdf-to-excel":
        out = os.path.join(tmpdir, "converted.xlsx")
        pdf_to_xlsx(first, out)
        return Path(out).read_bytes(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "xlsx"

    if slug in ("pdf-to-ppt", "pdf-to-powerpoint"):
        out = os.path.join(tmpdir, "converted.pptx")
        pdf_to_pptx_images(first, out, 150)
        return Path(out).read_bytes(), "application/vnd.openxmlformats-officedocument.presentationml.presentation", "pptx"

    if slug == "pdf-to-pdfa":
        out = os.path.join(tmpdir, "pdfa.pdf")
        pdf_to_pdfa_and_validate(first, out)
        return Path(out).read_bytes(), "application/pdf", "pdf"

    if slug == "repair-pdf":
        out = os.path.join(tmpdir, "repaired.pdf")
        repair_pdf(first, out)
        return Path(out).read_bytes(), "application/pdf", "pdf"

    if slug == "ocr-pdf":
        out = os.path.join(tmpdir, "ocr.pdf")
        ocr_pdf_multilang(first, out, "eng")
        return Path(out).read_bytes(), "application/pdf", "pdf"

    if slug in ("crop", "crop-pdf"):
        margins = {"top": 18.0, "bottom": 18.0, "left": 18.0, "right": 18.0}
        return crop_pdf(first_bytes, margins), "application/pdf", "pdf"

    if slug == "watermark":
        reader = PdfReader(first)
        w = float(reader.pages[0].mediabox.width)
        h = float(reader.pages[0].mediabox.height)
        overlay = _build_watermark_overlay_bytes(w, h, "DOCNIVO")
        if not overlay:
            raise RuntimeError("reportlab is required for watermark overlay")
        return stamp_overlay_pdf(first_bytes, overlay), "application/pdf", "pdf"

    if slug == "page-numbers":
        return add_page_number_metadata_note(first_bytes, "Page {n} of {total}"), "application/pdf", "pdf"

    if slug in ("forms", "pdf-forms"):
        return fill_and_flatten_forms(first_bytes, {}, True), "application/pdf", "pdf"

    if slug in ("protect", "protect-pdf"):
        out = os.path.join(tmpdir, "protected.pdf")
        pw = os.getenv("DEFAULT_PDF_PROTECT_PASSWORD", "docnivo-protected")
        protect_pdf_qpdf(first, out, pw)
        return Path(out).read_bytes(), "application/pdf", "pdf"

    if slug in ("unlock", "unlock-pdf"):
        return unlock_pdf_pypdf(first_bytes, ""), "application/pdf", "pdf"

    if slug in ("sign", "sign-pdf"):
        # Visible stamp overlay on last page + metadata note
        info = apply_visual_signature_note(first_bytes, "Signed via Docnivo")
        reader = PdfReader(first)
        last = reader.pages[-1]
        w, h = float(last.mediabox.width), float(last.mediabox.height)
        try:
            from reportlab.pdfgen import canvas
            buf = io.BytesIO()
            c = canvas.Canvas(buf, pagesize=(w, h))
            box_w, box_h = 220, 56
            x, y = max(24, w - box_w - 36), 28
            c.setStrokeColorRGB(0.15, 0.35, 0.75)
            c.setFillColorRGB(0.97, 0.98, 1.0)
            c.rect(x, y, box_w, box_h, fill=1, stroke=1)
            c.setFillColorRGB(0.1, 0.15, 0.3)
            c.setFont("Helvetica-Bold", 9)
            c.drawString(x + 10, y + 36, "SIGNED VIA DOCNIVO")
            c.setFont("Helvetica-Oblique", 10)
            c.drawString(x + 10, y + 20, str(info.get("signer", "Docnivo"))[:40])
            c.setFont("Helvetica", 7)
            c.drawString(x + 10, y + 7, "Visual signature stamp applied")
            c.save()
            stamped = stamp_overlay_pdf(first_bytes, buf.getvalue())
            return stamped, "application/pdf", "pdf"
        except Exception as exc:
            raise RuntimeError(f"sign-pdf stamp failed: {exc}") from exc

    if slug in ("redact", "redact-pdf"):
        return redact_pdf_pymupdf(first_bytes, []), "application/pdf", "pdf"

    if slug in ("compare", "compare-pdf"):
        if len(local_files) < 2:
            raise ValueError("compare-pdf requires 2 PDF files")
        diff = compare_pdf_text(first_bytes, Path(local_files[1]).read_bytes())
        return json.dumps(diff, indent=2).encode("utf-8"), "application/json", "json"

    raise ValueError(f"Unsupported tool slug in worker: {slug}")

@celery_app.task(name="app.tasks.process_job", soft_time_limit=120, time_limit=150)
def process_job(job_id: str):
    bucket = os.getenv("S3_BUCKET", "docnivo-files")
    s3 = get_s3()
    db = SessionLocal()
    try:
        job = db.query(Job).filter(Job.id == job_id).first()
        if not job:
            return
        job.status = "processing"
        db.commit()

        input_keys = json.loads(job.input_keys)
        with tempfile.TemporaryDirectory() as tmpdir:
            local_files = []
            for idx, key in enumerate(input_keys):
                local_path = os.path.join(tmpdir, f"in_{idx}")
                s3.download_file(bucket, key, local_path)
                local_files.append(local_path)

            out_bytes, content_type, ext = _dispatch_tool(job.tool_slug, local_files, tmpdir)
            out_path = os.path.join(tmpdir, f"output.{ext}")
            Path(out_path).write_bytes(out_bytes)

            out_key = f"outputs/{job_id}/{uuid.uuid4()}.{ext}"
            s3.upload_file(out_path, bucket, out_key, ExtraArgs={"ContentType": content_type})

        job.output_key = out_key
        job.status = "completed"
        db.commit()
    except Exception as exc:
        job = db.query(Job).filter(Job.id == job_id).first()
        if job:
            job.status = "failed"
            job.error_message = str(exc)[:300]
            db.commit()
    finally:
        db.close()

@celery_app.task(name="app.tasks.cleanup_expired_files")
def cleanup_expired_files():
    ttl = int(os.getenv("FILE_TTL_SECONDS", "3600"))
    cutoff = datetime.now(timezone.utc) - timedelta(seconds=ttl)
    bucket = os.getenv("S3_BUCKET", "docnivo-files")
    s3 = get_s3()
    db = SessionLocal()
    try:
        expired_jobs = db.query(Job).filter(Job.created_at < cutoff).all()
        for job in expired_jobs:
            keys = json.loads(job.input_keys or "[]")
            for k in keys:
                try:
                    s3.delete_object(Bucket=bucket, Key=k)
                except Exception:
                    pass
            if job.output_key:
                try:
                    s3.delete_object(Bucket=bucket, Key=job.output_key)
                except Exception:
                    pass
            db.delete(job)
        db.commit()
    finally:
        db.close()
