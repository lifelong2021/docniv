import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Compress PDF to 500KB — Docnivo",
  description: "Free 100% browser-based compress pdf to 500kb on Docnivo. No uploads, instant local processing.",
  alternates: { canonical: "https://docnivo.in/compress-pdf-to-500kb" },
};

export default function RoutePage() {
  redirect("/compress-pdf?target=500kb");
}