import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Compress PDF to 50KB — Docnivo",
  description: "Free 100% browser-based compress pdf to 50kb on Docnivo. Zero uploads, instant local processing.",
  alternates: { canonical: "https://docnivo.in/compress-pdf-to-50kb" },
};

export default function RoutePage() {
  redirect("/compress-pdf?target=50kb");
}