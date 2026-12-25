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
