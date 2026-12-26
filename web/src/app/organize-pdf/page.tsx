import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Organize PDF Pages — Docnivo",
  description: "Free 100% browser-based organize pdf pages on Docnivo. No uploads, instant local processing.",
  alternates: { canonical: "https://docnivo.in/organize-pdf" },
};

export default function RoutePage() {
  redirect("/?tool=organize");
}