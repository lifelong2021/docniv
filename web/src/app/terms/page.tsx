import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms & Conditions | Docnivo",
  description: "Terms of service for using Docnivo browser-based PDF tools.",
  alternates: { canonical: "https://docnivo.in/terms" },
};

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 text-zinc-800 space-y-6">
      <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
        <h1 className="text-2xl font-bold text-zinc-950">Terms &amp; Conditions</h1>
        <Link href="/" className="text-sm font-medium text-red-600 hover:underline">
          Back to Docnivo
        </Link>
      </div>
      <p className="text-xs text-zinc-500">Effective Date: December 26, 2026 · Domain: docnivo.in</p>

      <section className="space-y-2 text-sm leading-relaxed">
        <h2 className="text-base font-semibold text-zinc-900">1. Acceptance of Terms</h2>
        <p>
          By accessing or using Docnivo (https://docnivo.in), you agree to these Terms &amp; Conditions and all
          applicable laws.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed">
        <h2 className="text-base font-semibold text-zinc-900">2. Acceptable Use &amp; File Rights</h2>
        <p>
          You are solely responsible for the files you process and confirm you have the legal right to merge, split,
          compress, or convert them. Do not use Docnivo for unlawful, infringing, or harmful material.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed">
        <h2 className="text-base font-semibold text-zinc-900">3. As-Is Service &amp; Backups</h2>
        <p>
          Docnivo is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis without warranties of
          uninterrupted availability or lossless output across every PDF format. Always keep backup copies of
          important original documents.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed">
        <h2 className="text-base font-semibold text-zinc-900">4. Governing Law &amp; Contact</h2>
        <p>
          These terms are governed by the laws of India, with jurisdiction in Surat, Gujarat. Contact{" "}
          <a href="mailto:docniv.app@gmail.com" className="text-red-600 underline">
            docniv.app@gmail.com
          </a>{" "}
          for support or notices.
        </p>
      </section>
    </main>
  );
}