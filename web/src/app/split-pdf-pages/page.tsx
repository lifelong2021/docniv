import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Split PDF Pages Online — Docnivo",
  description: "Free 100% browser-based split pdf pages online on Docnivo. Zero uploads, instant local processing.",
  alternates: { canonical: "https://docnivo.in/split-pdf-pages" },
};

export default function RoutePage() {
  redirect("/split-pdf");
}