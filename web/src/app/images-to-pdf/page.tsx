import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Images to PDF Converter — Docnivo",
  description: "Free 100% browser-based images to pdf converter on Docnivo. Zero uploads, instant local processing.",
  alternates: { canonical: "https://docnivo.in/images-to-pdf" },
};

export default function RoutePage() {
  redirect("/jpg-to-pdf");
}