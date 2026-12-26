import Link from "next/link";

export default function Page() {
  return (
    <div className="min-h-screen bg-[#fafafa] text-zinc-900">
      <header className="sticky top-0 z-40 border-b border-zinc-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
          <Link href="/" className="flex items-center gap-2.5">
            <img src="/logo.png" alt="Docnivo" className="h-8 w-8 rounded-lg object-contain" />
            <span className="text-lg font-bold tracking-tight text-zinc-950">Docnivo</span>
          </Link>
          <nav className="flex items-center gap-2 text-xs font-medium text-zinc-600">
            <Link href="/about" className="rounded-lg px-3 py-1.5 hover:bg-zinc-100 hover:text-zinc-950">About</Link>
            <Link href="/privacy-policy" className="rounded-lg px-3 py-1.5 hover:bg-zinc-100 hover:text-zinc-950">Privacy</Link>
            <Link href="/terms" className="rounded-lg px-3 py-1.5 hover:bg-zinc-100 hover:text-zinc-950">Terms</Link>
            <Link href="/" className="rounded-lg bg-red-600 px-3 py-1.5 font-semibold text-white hover:bg-red-700">Open Tools</Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-12 space-y-8">
        <section className="rounded-3xl border border-zinc-200/80 bg-white p-8 shadow-sm">
          <div className="inline-flex items-center gap-2 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-[11px] font-semibold text-red-700">
            Zero-Backend Architecture
          </div>
          <h1 className="mt-4 text-3xl sm:text-4xl font-bold tracking-tight text-zinc-950">About Docnivo</h1>
          <p className="mt-3 max-w-2xl text-sm sm:text-base text-zinc-600 leading-relaxed">Browser-first PDF utilities engineered for speed, privacy, and predictable portal size limits.</p>
        </section>

        <section className="grid grid-cols-1 gap-5">
          <div className="rounded-2xl border border-zinc-200/80 bg-white p-6 space-y-2">
            <h2 className="text-base font-semibold text-zinc-950">100% Client-Side Execution</h2>
            <p className="text-sm text-zinc-600 leading-relaxed">Merge, split, rotate, organize, image-to-PDF, and quality-first target-size compression run locally in your browser using pdf-lib, pdfjs-dist, fflate, and canvas rasterization.</p>
          </div>
          <div className="rounded-2xl border border-zinc-200/80 bg-white p-6 space-y-2">
            <h2 className="text-base font-semibold text-zinc-950">Built for Real Upload Portals</h2>
            <p className="text-sm text-zinc-600 leading-relaxed">Target KB/MB compression uses binary search to preserve text and diagram readability while staying under strict application and exam portal caps.</p>
          </div>
        </section>

        <section className="rounded-2xl border border-zinc-200 bg-white p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Support &amp; Jurisdiction</div>
            <div className="mt-1 text-sm text-zinc-700">
              Contact <a href="mailto:docniv.app@gmail.com" className="font-semibold text-red-600 hover:underline">docniv.app@gmail.com</a> · Surat, Gujarat, India
            </div>
          </div>
          <Link href="/" className="inline-flex items-center justify-center rounded-xl bg-zinc-950 px-4 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800">
            Back to PDF Workspace
          </Link>
        </section>
      </main>
    </div>
  );
}