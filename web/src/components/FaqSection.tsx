const DOCNIVO_FAQS = [
  {
    q: "Are my PDFs uploaded to a server on Docnivo?",
    a: "No. Every merge, split, compression, scan cleanup, and ZIP export runs 100% locally in your browser with zero backend uploads or file storage.",
  },
  {
    q: "Can I compress a PDF to exact exam or portal limits like 100 KB or 200 KB?",
    a: "Yes. Choose portal presets (50 KB, 100 KB, 200 KB, 500 KB, and 1 MB) and compare legibility with the Before/After diff slider before saving.",
  },
  {
    q: "Does Docnivo work offline or in Airplane Mode?",
    a: "Yes. As an installable PWA, core client-side tools can run offline after caching so sensitive IDs, marksheets, and reports never leave your device.",
  },
  {
    q: "How does the SHA-256 hash-chain proof work?",
    a: "Docnivo calculates SHA-256 digests locally via Web Crypto for your input and output files and lets you export a plain-text isolation receipt.",
  },
  {
    q: "Can I bundle multiple portal files into one verified submission packet?",
    a: "Yes. Use the Submission Packet Builder to check slot size limits, generate a cover index PDF, and download a ZIP archive locally.",
  },
  {
    q: "Is Docnivo free, and how do I contact support?",
    a: "Docnivo is free with no login required. For preset requests or support, email docniv.app@gmail.com.",
  },
];

export function FaqSection() {
  return (
    <section
      aria-labelledby="docnivo-faq-heading"
      className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6"
    >
      <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-2xs sm:p-8">
        <div className="mb-6 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-red-600">
              Quick Answers
            </p>
            <h2
              id="docnivo-faq-heading"
              className="text-xl font-bold tracking-tight text-zinc-950 sm:text-2xl"
            >
              Frequently Asked Questions
            </h2>
          </div>
          <p className="text-xs text-zinc-500">
            Zero-upload browser processing · docniv.app@gmail.com
          </p>
        </div>

        <div className="divide-y divide-zinc-200/80">
          {DOCNIVO_FAQS.map((item) => (
            <details key={item.q} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-zinc-900 marker:content-none">
                <span>{item.q}</span>
                <span className="shrink-0 text-zinc-400 transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-2.5 pr-6 text-sm leading-relaxed text-zinc-600">
                {item.a}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}