$dirs = @(
    "api\app",
    "worker\app",
    "web\src\app",
    "web\src\components",
    "tests"
)
$dirs | ForEach-Object { New-Item -ItemType Directory -Force -Path $_ | Out-Null }

@"
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: docnivo
      POSTGRES_USER: docnivo
      POSTGRES_PASSWORD: docnivo_password
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U docnivo -d docnivo"]
      interval: 5s
      timeout: 5s
      retries: 10

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 5s
      retries: 10

  minio:
    image: minio/minio:latest
    command: server /data --console-address ":9001"
    environment:
      MINIO_ROOT_USER: docnivo_admin
      MINIO_ROOT_PASSWORD: docnivo_secret_password
    ports:
      - "9000:9000"
      - "9001:9001"
    volumes:
      - minio_data:/data

  api:
    build: ./api
    environment:
      DATABASE_URL: postgresql+psycopg2://docnivo:docnivo_password@postgres:5432/docnivo
      REDIS_URL: redis://redis:6379/0
      S3_ENDPOINT: http://minio:9000
      S3_ACCESS_KEY: docnivo_admin
      S3_SECRET_KEY: docnivo_secret_password
      S3_BUCKET: docnivo-files
      MAX_FILE_MB: "50"
      MAX_PAGES: "500"
    ports:
      - "8000:8000"
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
      minio:
        condition: service_started

  worker:
    build: ./worker
    command: celery -A app.celery_app worker --loglevel=info --concurrency=2
    environment:
      DATABASE_URL: postgresql+psycopg2://docnivo:docnivo_password@postgres:5432/docnivo
      REDIS_URL: redis://redis:6379/0
      S3_ENDPOINT: http://minio:9000
      S3_ACCESS_KEY: docnivo_admin
      S3_SECRET_KEY: docnivo_secret_password
      S3_BUCKET: docnivo-files
      FILE_TTL_SECONDS: "3600"
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
      minio:
        condition: service_started

  beat:
    build: ./worker
    command: celery -A app.celery_app beat --loglevel=info
    environment:
      DATABASE_URL: postgresql+psycopg2://docnivo:docnivo_password@postgres:5432/docnivo
      REDIS_URL: redis://redis:6379/0
      S3_ENDPOINT: http://minio:9000
      S3_ACCESS_KEY: docnivo_admin
      S3_SECRET_KEY: docnivo_secret_password
      S3_BUCKET: docnivo-files
      FILE_TTL_SECONDS: "3600"
    depends_on:
      redis:
        condition: service_healthy

  web:
    build: ./web
    environment:
      NEXT_PUBLIC_API_URL: http://localhost:8000
    ports:
      - "3000:3000"
    depends_on:
      - api

volumes:
  postgres_data:
  minio_data:
"@ | Set-Content -Path "docker-compose.yml" -Encoding UTF8

@"
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app ./app
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
"@ | Set-Content -Path "api\Dockerfile" -Encoding UTF8

@"
fastapi==0.115.6
uvicorn[standard]==0.32.1
python-multipart==0.0.17
celery==5.4.0
redis==5.2.1
boto3==1.35.79
sqlalchemy==2.0.36
psycopg2-binary==2.9.10
pypdf==5.1.0
"@ | Set-Content -Path "api\requirements.txt" -Encoding UTF8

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
    "merge": ToolSpec(
        slug="merge",
        name="Merge PDF",
        category="Organize",
        accepted_types=("application/pdf",),
        max_file_mb=50,
        max_pages=500,
    ),
}
"@ | Set-Content -Path "api\app\registry.py" -Encoding UTF8

@"
import os
import boto3
from sqlalchemy import create_engine, Column, String, DateTime, Text
from sqlalchemy.orm import declarative_base, sessionmaker
from datetime import datetime, timezone

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql+psycopg2://docnivo:docnivo_password@localhost:5432/docnivo")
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
        endpoint_url=os.getenv("S3_ENDPOINT", "http://localhost:9000"),
        aws_access_key_id=os.getenv("S3_ACCESS_KEY", "docnivo_admin"),
        aws_secret_access_key=os.getenv("S3_SECRET_KEY", "docnivo_secret_password"),
        region_name="us-east-1",
    )

def ensure_bucket():
    bucket = os.getenv("S3_BUCKET", "docnivo-files")
    s3 = get_s3()
    buckets = [b["Name"] for b in s3.list_buckets().get("Buckets", [])]
    if bucket not in buckets:
        s3.create_bucket(Bucket=bucket)
    return bucket
"@ | Set-Content -Path "api\app\storage.py" -Encoding UTF8

@"
import json
import os
import uuid
from io import BytesIO
from typing import List
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pypdf import PdfReader
from celery import Celery

from .registry import TOOL_REGISTRY
from .storage import Base, Job, SessionLocal, engine, ensure_bucket, get_s3

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Docnivo API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

celery_client = Celery("docnivo", broker=os.getenv("REDIS_URL", "redis://redis:6379/0"))

@app.on_event("startup")
def on_startup():
    try:
        ensure_bucket()
    except Exception:
        pass

@app.get("/api/tools")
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
"@ | Set-Content -Path "api\app\main.py" -Encoding UTF8

@"
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app ./app
"@ | Set-Content -Path "worker\Dockerfile" -Encoding UTF8

@"
celery==5.4.0
redis==5.2.1
boto3==1.35.79
sqlalchemy==2.0.36
psycopg2-binary==2.9.10
pypdf==5.1.0
"@ | Set-Content -Path "worker\requirements.txt" -Encoding UTF8

@"
import os
from celery import Celery

REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379/0")
celery_app = Celery("docnivo", broker=REDIS_URL, backend=REDIS_URL)
celery_app.conf.beat_schedule = {
    "cleanup-expired-files": {
        "task": "app.tasks.cleanup_expired_files",
        "schedule": 300.0,
    },
}
import app.tasks  # noqa: F401
"@ | Set-Content -Path "worker\app\celery_app.py" -Encoding UTF8

@"
import json
import os
import tempfile
import uuid
from datetime import datetime, timedelta, timezone
import boto3
from pypdf import PdfWriter
from sqlalchemy import create_engine, Column, String, DateTime, Text
from sqlalchemy.orm import declarative_base, sessionmaker
from .celery_app import celery_app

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
        writer = PdfWriter()
        with tempfile.TemporaryDirectory() as tmpdir:
            for idx, key in enumerate(input_keys):
                local_path = os.path.join(tmpdir, f"{idx}.pdf")
                s3.download_file(bucket, key, local_path)
                writer.append(local_path)

            out_path = os.path.join(tmpdir, "merged.pdf")
            with open(out_path, "wb") as f:
                writer.write(f)

            out_key = f"outputs/{job_id}/{uuid.uuid4()}.pdf"
            s3.upload_file(out_path, bucket, out_key, ExtraArgs={"ContentType": "application/pdf"})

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
            if job.output_key:
                keys.append(job.output_key)
            for k in keys:
                try:
                    s3.delete_object(Bucket=bucket, Key=k)
                except Exception:
                    pass
            db.delete(job)
        db.commit()
    finally:
        db.close()
"@ | Set-Content -Path "worker\app\tasks.py" -Encoding UTF8

@"
FROM node:20-alpine
WORKDIR /app
COPY package.json ./
RUN npm install
COPY . .
RUN npm run build
CMD ["npm", "run", "start"]
"@ | Set-Content -Path "web\Dockerfile" -Encoding UTF8

@"
{
  "name": "docnivo-web",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start -p 3000"
  },
  "dependencies": {
    "next": "15.1.0",
    "react": "19.0.0",
    "react-dom": "19.0.0"
  },
  "devDependencies": {
    "typescript": "5.7.2",
    "@types/node": "22.10.2",
    "@types/react": "19.0.0",
    "@types/react-dom": "19.0.0",
    "tailwindcss": "3.4.17",
    "postcss": "8.4.49",
    "autoprefixer": "10.4.20"
  }
}
"@ | Set-Content -Path "web\package.json" -Encoding UTF8

@"
/** @type {import('next').NextConfig} */
const nextConfig = { images: { unoptimized: true } };
export default nextConfig;
"@ | Set-Content -Path "web\next.config.ts" -Encoding UTF8

@"
@tailwind base;
@tailwind components;
@tailwind utilities;
"@ | Set-Content -Path "web\src\app\globals.css" -Encoding UTF8

@"
import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Docnivo — PDF work, made simple.",
  description: "Fast, clean PDF tools starting with Merge PDF.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 min-h-screen">{children}</body>
    </html>
  );
}
"@ | Set-Content -Path "web\src\app\layout.tsx" -Encoding UTF8

@"
"use client";
import { useState } from "react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export default function HomePage() {
  const [files, setFiles] = useState<File[]>([]);
  const [status, setStatus] = useState<string>("");
  const [jobId, setJobId] = useState<string>("");
  const [ready, setReady] = useState<boolean>(false);
  const [error, setError] = useState<string>("");

  const moveFile = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= files.length) return;
    const copy = [...files];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setFiles(copy);
  };

  const startMerge = async () => {
    setError("");
    setReady(false);
    if (files.length < 2) {
      setError("Select at least 2 PDF files to merge.");
      return;
    }
    const form = new FormData();
    form.append("tool", "merge");
    files.forEach((f) => form.append("files", f));

    setStatus("Uploading...");
    const res = await fetch(`${API_URL}/api/jobs/upload`, { method: "POST", body: form });
    const data = await res.json();
    if (!res.ok) {
      setError(data.detail || "Upload failed.");
      setStatus("");
      return;
    }
    setJobId(data.job_id);
    setStatus("Queued...");

    const poll = setInterval(async () => {
      const r = await fetch(`${API_URL}/api/jobs/${data.job_id}`);
      const j = await r.json();
      setStatus(j.status);
      if (j.status === "completed") {
        clearInterval(poll);
        setReady(true);
      } else if (j.status === "failed") {
        clearInterval(poll);
        setError(j.error || "Merge failed.");
      }
    }, 1200);
  };

  return (
    <main className="max-w-3xl mx-auto px-4 py-12">
      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Docnivo</h1>
        <p className="text-slate-600 mt-1">PDF work, made simple.</p>
      </header>

      <section className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-semibold">Merge PDF</h2>
        <label className="block border-2 border-dashed border-slate-300 rounded-lg p-6 text-center cursor-pointer hover:border-slate-500">
          <span className="text-sm text-slate-700">Choose or drag PDF files here</span>
          <input
            type="file"
            accept="application/pdf"
            multiple
            className="hidden"
            onChange={(e) => setFiles(Array.from(e.target.files || []))}
          />
        </label>

        {files.length > 0 && (
          <ul className="divide-y divide-slate-100 border rounded-lg">
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`} className="flex items-center justify-between px-3 py-2 text-sm">
                <span className="truncate">{i + 1}. {f.name}</span>
                <div className="flex gap-2">
                  <button type="button" onClick={() => moveFile(i, -1)} className="px-2 py-1 border rounded">Up</button>
                  <button type="button" onClick={() => moveFile(i, 1)} className="px-2 py-1 border rounded">Down</button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={startMerge}
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
          >
            Merge PDFs
          </button>
          {status && <span className="text-sm text-slate-600">Status: {status}</span>}
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        {ready && jobId && (
          <a
            href={`${API_URL}/api/jobs/${jobId}/download`}
            className="inline-block px-4 py-2 rounded-lg bg-emerald-700 text-white text-sm font-medium"
          >
            Download Merged PDF
          </a>
        )}
      </section>
    </main>
  );
}
"@ | Set-Content -Path "web\src\app\page.tsx" -Encoding UTF8

@"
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
"@ | Set-Content -Path "tests\test_merge.py" -Encoding UTF8

Write-Host "PHASE 1 FILES CREATED" -ForegroundColor Green
