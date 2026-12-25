import io
import os

os.environ.setdefault("DATABASE_URL", "sqlite:///./docnivo_local.db")

from fastapi.testclient import TestClient
from pypdf import PdfWriter

from api.app.main import app

client = TestClient(app)


def _blank_pdf_bytes() -> bytes:
    w = PdfWriter()
    w.add_blank_page(width=300, height=400)
    buf = io.BytesIO()
    w.write(buf)
    return buf.getvalue()


def test_consent_notice_endpoint():
    res = client.get("/api/ai/consent-notice")
    assert res.status_code == 200
    data = res.json()
    assert data["required"] is True
    assert "third-party AI" in data["notice"]


def test_ai_run_rejects_without_consent():
    res = client.post(
        "/api/ai/run",
        data={"mode": "summarize", "consent_given": "false"},
        files={"file": ("sample.pdf", _blank_pdf_bytes(), "application/pdf")},
    )
    assert res.status_code == 403


def test_ai_run_accepts_with_consent(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "test-key-offline-blank-pdf")
    res = client.post(
        "/api/ai/run",
        data={"mode": "summarize", "consent_given": "true"},
        files={"file": ("sample.pdf", _blank_pdf_bytes(), "application/pdf")},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["tool"] == "ai-summarize"
    assert data["provider"] == "gemini"
    assert data["pages_processed"] == 1
