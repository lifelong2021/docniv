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
            Privacy First
          </div>
          <h1 className="mt-4 text-3xl sm:text-4xl font-bold tracking-tight text-zinc-950">Privacy Policy</h1>
          <p className="mt-3 max-w-2xl text-sm sm:text-base text-zinc-600 leading-relaxed">Your documents stay on your device—no cloud upload queues or silent server retention.</p>
        </section>

        <section className="grid grid-cols-1 gap-5">
          <div className="rounded-2xl border border-zinc-200/80 bg-white p-6 space-y-2">
            <h2 className="text-base font-semibold text-zinc-950">No File Uploads</h2>
            <p className="text-sm text-zinc-600 leading-relaxed">Core PDF transformations execute in-memory inside your browser tab. Recent job history is stored locally in your browser storage and can be cleared anytime.</p>
          </div>
          <div className="rounded-2xl border border-zinc-200/80 bg-white p-6 space-y-2">
            <h2 className="text-base font-semibold text-zinc-950">Support Communications</h2>
            <p className="text-sm text-zinc-600 leading-relaxed">If you email docniv.app@gmail.com, your message is used solely to answer support or compliance inquiries.</p>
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