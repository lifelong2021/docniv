import "./globals.css";
import type { Metadata } from "next";
import { DocnivoSchema } from "@/components/DocnivoSchema";
import { FaqSection } from "@/components/FaqSection";

export const metadata: Metadata = {
  manifest: "/manifest.json",
  title: "Docnivo — PDF work, made simple.",
  description: "Fast, clean PDF tools starting with Merge PDF.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 min-h-screen">
        <DocnivoSchema />{children}
<FaqSection />        <FaqSection />
      </body>
    </html>
  );
}
