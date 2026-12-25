import io
import os
from typing import Dict, List
from pypdf import PdfReader

AI_CONSENT_NOTICE = (
    "Document text will be sent to a third-party AI provider on the server for processing. "
    "Do not upload confidential or regulated files without explicit consent."
)

DEFAULT_GEMINI_MODEL = os.environ.get("DOCNIVO_GEMINI_MODEL", "gemini-3.5-flash-lite")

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

def _call_gemini_chunks(mode: str, chunks: List[str], target_language: str) -> str:
    api_key = (os.environ.get("GEMINI_API_KEY") or "").strip()
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY is not set.")
    model_name = (os.environ.get("DOCNIVO_GEMINI_MODEL") or DEFAULT_GEMINI_MODEL).strip()
    from google import genai
    client = genai.Client(api_key=api_key)

    outputs: List[str] = []
    for idx, chunk in enumerate(chunks, start=1):
        if mode == "summarize":
            prompt = f"Summarize part {idx}/{len(chunks)} concisely with key bullet points:\n\n{chunk}"
        elif mode == "translate":
            prompt = f"Translate part {idx}/{len(chunks)} accurately to {target_language}. Preserve structure:\n\n{chunk}"
        elif mode == "pdf-to-markdown":
            prompt = f"Convert part {idx}/{len(chunks)} into clean Markdown (headings, lists, tables). Do not invent text:\n\n{chunk}"
        else:
            raise ValueError(f"Unsupported AI mode: {mode}")

        resp = client.models.generate_content(model=model_name, contents=prompt)
        outputs.append((resp.text or "").strip())

    if mode == "summarize" and len(outputs) > 1:
        combined = "\n\n".join(outputs)
        final_resp = client.models.generate_content(
            model=model_name,
            contents=f"Combine these section summaries into one crisp executive summary:\n\n{combined}",
        )
        return (final_resp.text or combined).strip()

    return "\n\n".join(outputs)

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

    if allow_local_fallback and provider_info["configured"] == "false":
        if mode == "pdf-to-markdown":
            output = joined or "_No extractable text found in PDF._"
        elif mode == "summarize":
            preview = " ".join(joined.split())[:600]
            output = f"Summary ({len(pages)} pages scanned): {preview or 'No text available.'}"
        elif mode == "translate":
            output = f"[Target: {target_language}]\n{joined or '_No text available._'}"
        else:
            raise ValueError(f"Unsupported AI mode: {mode}")
        provider_used = "local-fallback"
    elif allow_local_fallback and not chunks:
        if mode == "pdf-to-markdown":
            output = joined or "_No extractable text found in PDF._"
        elif mode == "summarize":
            output = f"Summary ({len(pages)} pages scanned): No text available."
        elif mode == "translate":
            output = f"[Target: {target_language}]\n_No text available._"
        else:
            raise ValueError(f"Unsupported AI mode: {mode}")
        provider_used = "local-fallback"
    elif provider_info["configured"] == "false":
        raise RuntimeError("No server AI API key configured (set GEMINI_API_KEY or OPENAI_API_KEY).")
    elif provider_info["provider"] == "gemini":
        if not chunks:
            output = "_No extractable text found in PDF (run OCR first for scanned PDFs)._"
        else:
            output = _call_gemini_chunks(mode, chunks, target_language)
        provider_used = "gemini"
    else:
        raise RuntimeError(f"Provider '{provider_info['provider']}' is not wired in phase7_ops.py yet.")

    return {
        "mode": mode,
        "provider": provider_used,
        "pages_processed": len(pages),
        "chunks_used": len(chunks),
        "output": output,
    }
