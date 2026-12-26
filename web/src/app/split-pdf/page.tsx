import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Split PDF Online Free — Extract Pages Locally | Docnivo",
  description: "Split PDFs by page ranges or extract specific pages in your browser with zero server uploads.",
  alternates: { canonical: "https://docnivo.in/split-pdf" },
  openGraph: {
    title: "Split PDF Online Free — Extract Pages Locally | Docnivo",
    description: "Split PDFs by page ranges or extract specific pages in your browser with zero server uploads.",
    url: "https://docnivo.in/split-pdf",
    siteName: "Docnivo",
    images: [{ url: "https://docnivo.in/logo.png", width: 512, height: 512 }],
    type: "website",
  },
};

export default function Page() {
  redirect("/?tool=split");
}