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
    const res = await fetch(${API_URL}/api/jobs/upload, { method: "POST", body: form });
    const data = await res.json();
    if (!res.ok) {
      setError(data.detail || "Upload failed.");
      setStatus("");
      return;
    }
    setJobId(data.job_id);
    setStatus("Queued...");

    const poll = setInterval(async () => {
      const r = await fetch(${API_URL}/api/jobs/);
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
              <li key={${f.name}-} className="flex items-center justify-between px-3 py-2 text-sm">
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
            href={${API_URL}/api/jobs//download}
            className="inline-block px-4 py-2 rounded-lg bg-emerald-700 text-white text-sm font-medium"
          >
            Download Merged PDF
          </a>
        )}
      </section>
    </main>
  );
}
