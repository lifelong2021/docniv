$ErrorActionPreference = "Stop"

New-Item -ItemType Directory -Force -Path "api\app" | Out-Null
New-Item -ItemType Directory -Force -Path "web\src\components" | Out-Null

@"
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
"@ | Set-Content -Path "api\app\routes_ai.py" -Encoding UTF8

if (-not (Test-Path "api\app\main.py")) {
@"
from fastapi import FastAPI
from api.app.routes_ai import router as ai_router

app = FastAPI(title="Docnivo API", version="1.0.0")
app.include_router(ai_router)

@app.get("/health")
def health() -> dict:
    return {"status": "ok", "service": "docnivo-api"}
"@ | Set-Content -Path "api\app\main.py" -Encoding UTF8
}

@"
"use client";

import React, { useState } from "react";

export type AiMode = "summarize" | "translate" | "pdf-to-markdown";

const DEFAULT_CONSENT_NOTICE =
  "Document text will be sent to a third-party AI provider on the server for processing. " +
  "Do not upload confidential or regulated files without explicit consent.";

interface AiConsentPanelProps {
  mode: AiMode;
  consentNotice?: string;
  apiBaseUrl?: string;
}

export function AiConsentPanel({
  mode,
  consentNotice = DEFAULT_CONSENT_NOTICE,
  apiBaseUrl = "",
}: AiConsentPanelProps) {
  const [file, setFile] = useState<File | null>(null);
  const [consentGiven, setConsentGiven] = useState(false);
  const [targetLanguage, setTargetLanguage] = useState("English");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setOutput(null);

    if (!file) {
      setError("Please select a PDF file first.");
      return;
    }
    if (!consentGiven) {
      setError("You must check the consent notice before running AI processing.");
      return;
    }

    const formData = new FormData();
    formData.append("mode", mode);
    formData.append("consent_given", "true");
    formData.append("target_language", targetLanguage);
    formData.append("file", file);

    setLoading(true);
    try {
      const res = await fetch(`${apiBaseUrl}/api/ai/run`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.detail || "AI request failed.");
      } else {
        setOutput(String(data.output ?? ""));
      }
    } catch {
      setError("Network error while contacting the Docnivo API.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border p-5">
      <div className="rounded-lg border bg-amber-50 p-3 text-sm text-amber-950">
        <p className="font-medium">AI Processing Notice</p>
        <p className="mt-1">{consentNotice}</p>
      </div>

      <div>
        <label className="block text-sm font-medium">PDF File</label>
        <input
          type="file"
          accept="application/pdf"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="mt-1 block w-full text-sm"
        />
      </div>

      {mode === "translate" && (
        <div>
          <label className="block text-sm font-medium">Target Language</label>
          <input
            type="text"
            value={targetLanguage}
            onChange={(e) => setTargetLanguage(e.target.value)}
            className="mt-1 block w-full rounded border px-3 py-2 text-sm"
          />
        </div>
      )}

      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          checked={consentGiven}
          onChange={(e) => setConsentGiven(e.target.checked)}
          className="mt-1"
        />
        <span>I explicitly consent to sending this PDF&apos;s extracted text to the server AI provider.</span>
      </label>

      <button
        type="submit"
        disabled={loading || !consentGiven || !file}
        className="rounded-lg bg-emerald-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {loading ? "Processing..." : `Run ${mode}`}
      </button>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {output && (
        <pre className="max-h-96 overflow-auto rounded-lg bg-neutral-950 p-4 text-xs text-neutral-100 whitespace-pre-wrap">
          {output}
        </pre>
      )}
    </form>
  );
}
"@ | Set-Content -Path "web\src\components\AiConsentPanel.tsx" -Encoding UTF8

Write-Host "PHASE 7 API & UI FILES CREATED" -ForegroundColor Green
