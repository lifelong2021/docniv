import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Merge PDF Files Online — Docnivo",
  description: "Free 100% browser-based merge pdf files online on Docnivo. Zero uploads, instant local processing.",
  alternates: { canonical: "https://docnivo.in/merge-pdf-files" },
};

export default function RoutePage() {
  redirect("/merge-pdf");
}