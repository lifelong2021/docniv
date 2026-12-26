import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About Us | Docnivo",
  description: "Learn about Docnivo — 100% client-side PDF tools built for speed, privacy, and zero server uploads.",
  alternates: { canonical: "https://docnivo.in/about" },
};

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-[#fafafa] text-zinc-900 flex flex-col">
      <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2.5">
            <img src="/logo.png" alt="Docnivo" className="h-8 w-8 rounded-lg object-contain" />
            <span className="text-lg font-bold tracking-tight text-zinc-950">Docnivo</span>
          </Link>
          <nav className="flex items-center gap-4 text-xs sm:text-sm font-medium text-zinc-600">
            <Link href="/about" className="text-red-600 font-semibold">About Us</Link>
            <Link href="/privacy-policy" className="hover:text-zinc-950 transition-colors">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-zinc-950 transition-colors">Terms &amp; Conditions</Link>
            <Link href="/" className="rounded-lg bg-red-600 px-3.5 py-1.5 text-white hover:bg-red-700 transition-colors">
              Open Tools
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 space-y-6">
        <section className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-sm space-y-4">
          <span className="inline-flex items-center rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
            Zero-Backend PDF Utility
          </span>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-950">About Docnivo</h1>
          <p className="text-sm sm:text-base leading-relaxed text-zinc-600">
            Docnivo is a browser-first document toolkit built so you can merge, split, remove pages, convert images,
            and compress PDFs with target KB/MB controls—without uploading private files to remote servers.
          </p>
        </section>

        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-zinc-950">100% Local Processing</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">
              Files stay inside your browser memory using client-side PDF and canvas engines.
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-zinc-950">Quality-Aware Targets</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">
              Structural cleanup plus binary-searched raster compression for form and portal limits.
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-zinc-950">Built in Surat, India</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">
              Direct support via{" "}
              <a href="mailto:docniv.app@gmail.com" className="text-red-600 font-medium hover:underline">
                docniv.app@gmail.com
              </a>
              .
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-200 bg-white py-6 text-xs text-zinc-500">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4">
          <span>Docnivo · Surat, Gujarat, India</span>
          <div className="flex items-center gap-4">
            <Link href="/about" className="hover:text-zinc-900">About Us</Link>
            <Link href="/privacy-policy" className="hover:text-zinc-900">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-zinc-900">Terms &amp; Conditions</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}