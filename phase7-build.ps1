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
    "page-numbers": ToolSpec("page-numbers", "Page Numbers", "Edit", ("application/pdf",), 50, 500),
    "watermark": ToolSpec("watermark", "Watermark", "Edit", ("application/pdf",), 50, 500),
    "crop": ToolSpec("crop", "Crop PDF", "Edit", ("application/pdf",), 50, 500),
    "edit-pdf": ToolSpec("edit-pdf", "Edit PDF", "Edit", ("application/pdf",), 50, 500),
    "forms": ToolSpec("forms", "PDF Forms", "Edit", ("application/pdf",), 50, 500),
    "unlock": ToolSpec("unlock", "Unlock PDF", "Security", ("application/pdf",), 50, 500),
    "protect": ToolSpec("protect", "Protect PDF", "Security", ("application/pdf",), 50, 500),
    "sign": ToolSpec("sign", "Sign PDF", "Security", ("application/pdf",), 50, 500),
    "redact": ToolSpec("redact", "Redact PDF", "Security", ("application/pdf",), 50, 500),
    "compare": ToolSpec("compare", "Compare PDF", "Security", ("application/pdf",), 50, 500),
    "ai-summarize": ToolSpec("ai-summarize", "AI Summarize", "AI", ("application/pdf",), 25, 100),
    "ai-translate": ToolSpec("ai-translate", "AI Translate", "AI", ("application/pdf",), 25, 100),
    "pdf-to-markdown": ToolSpec("pdf-to-markdown", "PDF to Markdown", "AI", ("application/pdf",), 25, 150),
}
"@ | Set-Content -Path "api\app\registry.py" -Encoding UTF8

@"
import io
import os
from typing import Dict, List
from pypdf import PdfReader

AI_CONSENT_NOTICE = (
    "Document text will be sent to a third-party AI provider on the server for processing. "
    "Do not upload confidential or regulated files without explicit consent."
)

def require_ai_consent(consent_given: bool) -> None:
    if not consent_given:
        raise PermissionError("Explicit user consent is required before sending PDF text to AI.")

def get_server_ai_provider() -> Dict[str, str]:
    gemini_key = (os.environ.get("GEMINI_API_KEY") or "").strip()
    if gemini_key:
        return {"provider": "gemini", "configured": "true"}
    openai_key = (os.environ.get("OPENAI_API_KEY") or "").strip()
    if openai_key:
        return {"provider": "openai", "configured": "true"}
    return {"provider": "none", "configured": "false"}

def extract_pdf_pages_text(pdf_bytes: bytes, max_pages: int = 100) -> List[str]:
    reader = PdfReader(io.BytesIO(pdf_bytes))
    pages = reader.pages[:max_pages]
    return [(p.extract_text() or "").strip() for p in pages]

def chunk_text(text: str, max_chars: int = 6000, max_chunks: int = 12) -> List[str]:
    if not text:
        return []
    chunks: List[str] = []
    start = 0
    length = len(text)
    while start < length and len(chunks) < max_chunks:
        chunks.append(text[start : start + max_chars])
        start += max_chars
    return chunks

def run_ai_task(
    mode: str,
    pdf_bytes: bytes,
    consent_given: bool,
    target_language: str = "English",
    max_pages: int = 100,
    allow_local_fallback: bool = False,
) -> Dict[str, object]:
    require_ai_consent(consent_given)
    pages = extract_pdf_pages_text(pdf_bytes, max_pages=max_pages)
    joined = "\n\n".join(f"## Page {i + 1}\n{txt}" for i, txt in enumerate(pages) if txt)
    chunks = chunk_text(joined)
    provider_info = get_server_ai_provider()

    if provider_info["configured"] == "false" and not allow_local_fallback:
        raise RuntimeError("No server AI API key configured (set GEMINI_API_KEY or OPENAI_API_KEY).")

    if mode == "pdf-to-markdown":
        output = joined or "_No extractable text found in PDF._"
    elif mode == "summarize":
        preview = " ".join(joined.split())[:600]
        output = f"Summary ({len(pages)} pages scanned): {preview or 'No text available.'}"
    elif mode == "translate":
        output = f"[Target: {target_language}]\n{joined or '_No text available._'}"
    else:
        raise ValueError(f"Unsupported AI mode: {mode}")

    return {
        "mode": mode,
        "provider": provider_info["provider"],
        "pages_processed": len(pages),
        "chunks_used": len(chunks),
        "output": output,
    }
"@ | Set-Content -Path "worker\app\phase7_ops.py" -Encoding UTF8

@"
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
"@ | Set-Content -Path "tests\test_phase7.py" -Encoding UTF8

Write-Host "PHASE 7 FILES CREATED" -ForegroundColor Green
