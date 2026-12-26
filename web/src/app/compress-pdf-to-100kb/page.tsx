import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Compress PDF to 100KB — Docnivo",
  description: "Free 100% browser-based compress pdf to 100kb on Docnivo. No uploads, instant local processing.",
  alternates: { canonical: "https://docnivo.in/compress-pdf-to-100kb" },
};

export default function RoutePage() {
  redirect("/compress-pdf?target=100kb");
}