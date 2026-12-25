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
