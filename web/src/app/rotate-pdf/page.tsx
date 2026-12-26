import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Rotate PDF Pages — Docnivo",
  description: "Free 100% browser-based rotate pdf pages on Docnivo. No uploads, instant local processing.",
  alternates: { canonical: "https://docnivo.in/rotate-pdf" },
};

export default function RoutePage() {
  redirect("/?tool=rotate");
}