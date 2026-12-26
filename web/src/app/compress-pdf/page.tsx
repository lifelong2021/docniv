import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Compress PDF Online Free — Reduce File Size Locally | Docnivo",
  description: "Shrink PDF file size right in your browser while keeping files private on your device. No upload limits.",
  alternates: { canonical: "https://docnivo.in/compress-pdf" },
  openGraph: {
    title: "Compress PDF Online Free — Reduce File Size Locally | Docnivo",
    description: "Shrink PDF file size right in your browser while keeping files private on your device. No upload limits.",
    url: "https://docnivo.in/compress-pdf",
    siteName: "Docnivo",
    images: [{ url: "https://docnivo.in/logo.png", width: 512, height: 512 }],
    type: "website",
  },
};

export default function Page() {
  redirect("/?tool=compress");
}