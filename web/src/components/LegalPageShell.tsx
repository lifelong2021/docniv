"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  FileText,
  Layers,
  Mail,
  MapPin,
  Minimize2,
  Scissors,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

export interface LegalSection {
  num: string;
  title: string;
  body: string;
  highlight?: string;
}

interface LegalPageShellProps {
  active: "about" | "privacy" | "terms";
  badge: string;
  title: string;
  subtitle: string;
  updatedLabel: string;
  highlights: { label: string; value: string }[];
  sections: LegalSection[];
}

export function LegalPageShell({
  active,
  badge,
  title,
  subtitle,
  updatedLabel,
  highlights,
  sections,
}: LegalPageShellProps) {
  const [copied, setCopied] = useState(false);

  const copyEmail = () => {
    navigator.clipboard?.writeText("docniv.app@gmail.com");
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="min-h-screen bg-[#f6f7f9] text-zinc-900 selection:bg-red-100 selection:text-red-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-zinc-200/80 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
          <div className="flex items-center gap-5">
            <Link href="/" className="group flex items-center gap-2.5">
              <img
                src="/logo.png"
                alt="Docnivo"
                className="h-8 w-8 rounded-lg object-contain ring-1 ring-zinc-200/80 transition-transform duration-200 group-hover:scale-105"
              />
              <span className="text-[15px] font-bold tracking-tight text-zinc-950">Docnivo</span>
            </Link>

            <nav className="hidden sm:flex items-center gap-1 rounded-xl bg-zinc-100/90 p-1 text-xs font-medium">
              <Link
                href="/about"
                className={`rounded-lg px-3 py-1.5 transition ${
                  active === "about"
                    ? "bg-white text-zinc-950 shadow-2xs font-semibold"
                    : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                About
              </Link>
              <Link
                href="/privacy-policy"
                className={`rounded-lg px-3 py-1.5 transition ${
                  active === "privacy"
                    ? "bg-white text-zinc-950 shadow-2xs font-semibold"
                    : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                Privacy
              </Link>
              <Link
                href="/terms"
                className={`rounded-lg px-3 py-1.5 transition ${
                  active === "terms"
                    ? "bg-white text-zinc-950 shadow-2xs font-semibold"
                    : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                Terms
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Workspace</span>
            </Link>
            <Link
              href="/compress-pdf"
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-red-700 transition"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Open Tools</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-10 space-y-8">
        {/* Hero Banner */}
        <section className="relative overflow-hidden rounded-3xl border border-zinc-200/90 bg-white p-7 sm:p-10 shadow-[0_20px_50px_-30px_rgba(9,9,11,0.18)]">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-red-500/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-zinc-900/5 blur-3xl" />

          <div className="relative flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
            <div className="max-w-2xl space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-red-200/80 bg-red-50/80 px-3 py-1 text-[11px] font-semibold text-red-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{badge}</span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-zinc-950 leading-[1.08]">
                {title}
              </h1>
              <p className="text-sm sm:text-base text-zinc-600 leading-relaxed">
                {subtitle}
              </p>
            </div>

            <div className="shrink-0 rounded-2xl border border-zinc-200/80 bg-zinc-50/90 px-4 py-3 text-xs text-zinc-600">
              <div className="font-semibold text-zinc-900">{updatedLabel}</div>
              <div className="mt-0.5 flex items-center gap-1.5 text-zinc-500">
                <MapPin className="h-3.5 w-3.5 text-red-600" />
                <span>Surat, Gujarat, India</span>
              </div>
            </div>
          </div>

          {/* Stat Strip */}
          <div className="relative mt-8 grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-zinc-100 pt-6">
            {highlights.map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-zinc-200/70 bg-zinc-50/60 px-4 py-3.5"
              >
                <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  {item.label}
                </div>
                <div className="mt-1 text-sm font-semibold text-zinc-900">
                  {item.value}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Main Bento + Sticky Support Rail */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-4">
            {sections.map((sec, idx) => (
              <article
                key={sec.num}
                className={`group rounded-2xl border border-zinc-200/90 bg-white p-6 shadow-2xs transition hover:border-red-200 hover:shadow-md ${
                  idx === 0 ? "md:col-span-2" : ""
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex h-7 items-center rounded-lg bg-zinc-950 px-2.5 font-mono text-[11px] font-semibold text-white">
                    {sec.num}
                  </span>
                  {sec.highlight && (
                    <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-semibold text-red-700 border border-red-100">
                      {sec.highlight}
                    </span>
                  )}
                </div>
                <h2 className="mt-4 text-lg font-semibold tracking-tight text-zinc-950 group-hover:text-red-700 transition-colors">
                  {sec.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                  {sec.body}
                </p>
              </article>
            ))}
          </div>

          <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
            {/* Direct Support Card */}
            <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 shadow-2xs space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-red-600 border border-red-100">
                  <Mail className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-zinc-950">Direct Support</div>
                  <div className="text-xs text-zinc-500">Questions, feedback, or compliance</div>
                </div>
              </div>

              <div className="rounded-xl border border-zinc-200/80 bg-zinc-50 p-3 flex items-center justify-between gap-2">
                <a
                  href="mailto:docniv.app@gmail.com"
                  className="truncate text-xs font-semibold text-red-600 hover:underline"
                >
                  docniv.app@gmail.com
                </a>
                <button
                  type="button"
                  onClick={copyEmail}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-100 transition"
                >
                  {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </button>
              </div>
            </div>

            {/* Quick Launch Tools */}
            <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 shadow-2xs space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Core Workflows
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/merge-pdf"
                  className="flex items-center gap-2 rounded-xl border border-zinc-200/80 px-3 py-2.5 text-xs font-semibold text-zinc-800 hover:border-red-200 hover:bg-red-50/50 hover:text-red-700 transition"
                >
                  <Layers className="h-3.5 w-3.5 text-red-600" />
                  <span>Merge PDF</span>
                </Link>
                <Link
                  href="/split-pdf"
                  className="flex items-center gap-2 rounded-xl border border-zinc-200/80 px-3 py-2.5 text-xs font-semibold text-zinc-800 hover:border-red-200 hover:bg-red-50/50 hover:text-red-700 transition"
                >
                  <Scissors className="h-3.5 w-3.5 text-red-600" />
                  <span>Split PDF</span>
                </Link>
                <Link
                  href="/compress-pdf"
                  className="flex items-center gap-2 rounded-xl border border-zinc-200/80 px-3 py-2.5 text-xs font-semibold text-zinc-800 hover:border-red-200 hover:bg-red-50/50 hover:text-red-700 transition"
                >
                  <Minimize2 className="h-3.5 w-3.5 text-red-600" />
                  <span>Compress PDF</span>
                </Link>
                <Link
                  href="/jpg-to-pdf"
                  className="flex items-center gap-2 rounded-xl border border-zinc-200/80 px-3 py-2.5 text-xs font-semibold text-zinc-800 hover:border-red-200 hover:bg-red-50/50 hover:text-red-700 transition"
                >
                  <FileText className="h-3.5 w-3.5 text-red-600" />
                  <span>JPG to PDF</span>
                </Link>
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}