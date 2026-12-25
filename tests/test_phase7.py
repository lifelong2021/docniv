import io
import pytest
from pypdf import PdfWriter
from api.app.registry import TOOL_REGISTRY
from worker.app.phase7_ops import chunk_text, run_ai_task

def make_pdf(pages: int = 2) -> bytes:
    w = PdfWriter()
    for _ in range(pages):
        w.add_blank_page(width=300, height=400)
    buf = io.BytesIO()
    w.write(buf)
    return buf.getvalue()

def test_registry_has_33_tools():
    assert len(TOOL_REGISTRY) == 33

def test_ai_requires_consent():
    with pytest.raises(PermissionError):
        run_ai_task("summarize", make_pdf(1), consent_given=False, allow_local_fallback=True)

def test_ai_modes_with_fallback_and_chunk_cap():
    src = make_pdf(2)
    md = run_ai_task("pdf-to-markdown", src, consent_given=True, allow_local_fallback=True)
    assert md["mode"] == "pdf-to-markdown"
    assert md["pages_processed"] == 2

    summary = run_ai_task("summarize", src, consent_given=True, allow_local_fallback=True)
    assert summary["mode"] == "summarize"

    translated = run_ai_task("translate", src, consent_given=True, target_language="Hindi", allow_local_fallback=True)
    assert "[Target: Hindi]" in translated["output"]

    chunks = chunk_text("a" * 200000, max_chars=5000, max_chunks=5)
    assert len(chunks) == 5
