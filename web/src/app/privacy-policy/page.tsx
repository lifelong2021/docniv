import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy | Docnivo",
  description: "How Docnivo handles privacy: 100% client-side PDF processing with zero file uploads to servers.",
  alternates: { canonical: "https://docnivo.in/privacy-policy" },
};

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 text-zinc-800 space-y-6">
      <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
        <h1 className="text-2xl font-bold text-zinc-950">Privacy Policy</h1>
        <Link href="/" className="text-sm font-medium text-red-600 hover:underline">
          Back to Docnivo
        </Link>
      </div>
      <p className="text-xs text-zinc-500">Effective Date: December 26, 2026 · Domain: docnivo.in</p>

      <section className="space-y-2 text-sm leading-relaxed">
        <h2 className="text-base font-semibold text-zinc-900">1. Zero Server File Uploads</h2>
        <p>
          Docnivo is designed to process PDFs and images locally inside your browser using client-side libraries.
          Your documents are not uploaded to, stored on, or inspected by Docnivo backend servers.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed">
        <h2 className="text-base font-semibold text-zinc-900">2. Hosting, Caching & Local Storage</h2>
        <p>
          Static site assets are delivered via CDN/hosting infrastructure (such as Vercel), which may record standard
          request metadata (IP address, user agent, timestamp) for security and reliability. Your browser may also
          store UI preferences or recent tool selections locally.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed">
        <h2 className="text-base font-semibold text-zinc-900">3. Third-Party Scripts & Assets</h2>
        <p>
          If external CDN scripts or fonts are loaded in your browser, those providers follow their own respective
          privacy terms. Avoid processing highly sensitive regulated records on shared or untrusted public devices.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed">
        <h2 className="text-base font-semibold text-zinc-900">4. Contact</h2>
        <p>
          For privacy questions or requests, email{" "}
          <a href="mailto:docniv.app@gmail.com" className="text-red-600 underline">
            docniv.app@gmail.com
          </a>{" "}
          (Surat, Gujarat, India).
        </p>
      </section>
    </main>
  );
}