import json
import os
import uuid
from io import BytesIO
from typing import List
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from contextlib import asynccontextmanager
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pypdf import PdfReader
from celery import Celery

from .registry import TOOL_REGISTRY
from .storage import Base, Job, SessionLocal, engine, ensure_bucket, get_s3

Base.metadata.create_all(bind=engine)

@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        ensure_bucket()
    except Exception as exc:
        print(f"Startup bucket check skipped: {exc}")
    yield

app = FastAPI(title="Docnivo API", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

celery_client = Celery("docnivo", broker=os.getenv("REDIS_URL", "redis://redis:6379/0"))

def list_tools():
    return [t.__dict__ for t in TOOL_REGISTRY.values()]

def validate_pdf_bytes(data: bytes, spec):
    if len(data) > spec.max_file_mb * 1024 * 1024:
        raise HTTPException(status_code=400, detail=f"File exceeds {spec.max_file_mb}MB limit.")
    if not data.startswith(b"%PDF-"):
        raise HTTPException(status_code=400, detail="Invalid PDF file content.")
    try:
        reader = PdfReader(BytesIO(data))
        if reader.is_encrypted:
            raise HTTPException(status_code=400, detail="Encrypted PDFs are not supported for merge.")
        if len(reader.pages) > spec.max_pages:
            raise HTTPException(status_code=400, detail=f"PDF exceeds {spec.max_pages} page limit.")
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=400, detail="Corrupt or unreadable PDF file.")

@app.post("/api/jobs/upload")
async def create_job(tool: str = Form(...), files: List[UploadFile] = File(...)):
    spec = TOOL_REGISTRY.get(tool)
    if not spec:
        raise HTTPException(status_code=404, detail="Unknown tool.")
    if len(files) < 2 and tool == "merge":
        raise HTTPException(status_code=400, detail="Upload at least 2 PDF files to merge.")

    bucket = ensure_bucket()
    s3 = get_s3()
    job_id = str(uuid.uuid4())
    input_keys = []

    for upload in files:
        content = await upload.read()
        validate_pdf_bytes(content, spec)
        key = f"uploads/{job_id}/{uuid.uuid4()}.pdf"
        s3.put_object(Bucket=bucket, Key=key, Body=content, ContentType="application/pdf")
        input_keys.append(key)

    db = SessionLocal()
    try:
        job = Job(id=job_id, tool_slug=tool, status="queued", input_keys=json.dumps(input_keys))
        db.add(job)
        db.commit()
    finally:
        db.close()

    celery_client.send_task("app.tasks.process_job", args=[job_id])
    return {"job_id": job_id, "status": "queued"}

@app.get("/api/jobs/{job_id}")
def get_job(job_id: str):
    db = SessionLocal()
    try:
        job = db.query(Job).filter(Job.id == job_id).first()
        if not job:
            raise HTTPException(status_code=404, detail="Job not found.")
        return {
            "job_id": job.id,
            "tool": job.tool_slug,
            "status": job.status,
            "error": job.error_message,
            "download_ready": job.status == "completed" and bool(job.output_key),
        }
    finally:
        db.close()

@app.get("/api/jobs/{job_id}/download")
def download_job(job_id: str):
    db = SessionLocal()
    try:
        job = db.query(Job).filter(Job.id == job_id).first()
        if not job or job.status != "completed" or not job.output_key:
            raise HTTPException(status_code=404, detail="Output not ready.")
        bucket = os.getenv("S3_BUCKET", "docnivo-files")
        s3 = get_s3()
        obj = s3.get_object(Bucket=bucket, Key=job.output_key)
        return StreamingResponse(
            obj["Body"],
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="docnivo-{job.tool_slug}.pdf"'},
        )
    finally:
        db.close()

from .routes_ai import router as ai_router
app.include_router(ai_router)

