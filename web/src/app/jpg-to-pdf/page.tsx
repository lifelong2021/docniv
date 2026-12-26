import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "JPG to PDF Converter Free — 100% Browser-Based | Docnivo",
  description: "Convert JPG and PNG images into a single clean PDF instantly in your browser with zero uploads.",
  alternates: { canonical: "https://docnivo.in/jpg-to-pdf" },
  openGraph: {
    title: "JPG to PDF Converter Free — 100% Browser-Based | Docnivo",
    description: "Convert JPG and PNG images into a single clean PDF instantly in your browser with zero uploads.",
    url: "https://docnivo.in/jpg-to-pdf",
    siteName: "Docnivo",
    images: [{ url: "https://docnivo.in/logo.png", width: 512, height: 512 }],
    type: "website",
  },
};

export default function Page() {
  redirect("/?tool=images-to-pdf");
}