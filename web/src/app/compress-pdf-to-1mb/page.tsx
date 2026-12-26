import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Compress PDF to 1MB — Docnivo",
  description: "Free 100% browser-based compress pdf to 1mb on Docnivo. No uploads, instant local processing.",
  alternates: { canonical: "https://docnivo.in/compress-pdf-to-1mb" },
};

export default function RoutePage() {
  redirect("/compress-pdf?target=1mb");
}