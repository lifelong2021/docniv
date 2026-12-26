import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "PDF to JPG Converter — Docnivo",
  description: "Free 100% browser-based pdf to jpg converter on Docnivo. No uploads, instant local processing.",
  alternates: { canonical: "https://docnivo.in/pdf-to-jpg" },
};

export default function RoutePage() {
  redirect("/?tool=pdf-to-jpg");
}