import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Delete PDF Pages — Docnivo",
  description: "Free 100% browser-based delete pdf pages on Docnivo. No uploads, instant local processing.",
  alternates: { canonical: "https://docnivo.in/delete-pdf-pages" },
};

export default function RoutePage() {
  redirect("/?tool=remove");
}