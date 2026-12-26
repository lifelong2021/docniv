import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Merge PDF Online Free — 100% Local & Private | Docnivo",
  description: "Combine multiple PDF files in custom order directly inside your browser. Zero uploads, instant auto-download.",
  alternates: { canonical: "https://docnivo.in/merge-pdf" },
  openGraph: {
    title: "Merge PDF Online Free — 100% Local & Private | Docnivo",
    description: "Combine multiple PDF files in custom order directly inside your browser. Zero uploads, instant auto-download.",
    url: "https://docnivo.in/merge-pdf",
    siteName: "Docnivo",
    images: [{ url: "https://docnivo.in/logo.png", width: 512, height: 512 }],
    type: "website",
  },
};

export default function Page() {
  redirect("/?tool=merge");
}