from typing import Literal, Optional
from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from pydantic import BaseModel

from api.app.registry import TOOL_REGISTRY
from worker.app.phase7_ops import AI_CONSENT_NOTICE, run_ai_task

router = APIRouter(prefix="/api/ai", tags=["ai"])

AI_SLUGS = {
    "summarize": "ai-summarize",
    "translate": "ai-translate",
    "pdf-to-markdown": "pdf-to-markdown",
}

class ConsentNoticeResponse(BaseModel):
    notice: str
    required: bool = True

@router.get("/consent-notice", response_model=ConsentNoticeResponse)
def get_consent_notice() -> ConsentNoticeResponse:
    return ConsentNoticeResponse(notice=AI_CONSENT_NOTICE, required=True)

@router.post("/run")
async def run_ai_endpoint(
    mode: Literal["summarize", "translate", "pdf-to-markdown"] = Form(...),
    consent_given: bool = Form(...),
    target_language: str = Form("English"),
    max_pages: Optional[int] = Form(None),
    file: UploadFile = File(...),
) -> dict:
    if not consent_given:
        raise HTTPException(
            status_code=403,
            detail="Explicit user consent is required before sending PDF text to AI.",
        )

    slug = AI_SLUGS[mode]
    spec = TOOL_REGISTRY.get(slug)
    if spec is None:
        raise HTTPException(status_code=500, detail=f"Tool spec missing for {slug}.")

    pdf_bytes = await file.read()
    max_bytes = spec.max_file_mb * 1024 * 1024
    if not pdf_bytes:
        raise HTTPException(status_code=400, detail="Uploaded PDF is empty.")
    if len(pdf_bytes) > max_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds {spec.max_file_mb}MB limit for {spec.name}.",
        )

    page_cap = min(max_pages or spec.max_pages, spec.max_pages)

    try:
        result = run_ai_task(
            mode=mode,
            pdf_bytes=pdf_bytes,
            consent_given=True,
            target_language=target_language,
            max_pages=page_cap,
            allow_local_fallback=False,
        )
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    return {
        "tool": slug,
        "notice": AI_CONSENT_NOTICE,
        **result,
    }
