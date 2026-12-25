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
