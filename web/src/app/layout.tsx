import "./globals.css";
import type { Metadata } from "next";
import { DocnivoSchema } from "@/components/DocnivoSchema";
export const metadata: Metadata = {
  manifest: "/manifest.json",
  title: "Docnivo â€” PDF work, made simple.",
  description: "Fast, clean PDF tools starting with Merge PDF.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-2935877853323055" crossOrigin="anonymous" />
      </head>
      <body className="bg-slate-50 text-slate-900 min-h-screen">
        <DocnivoSchema />{children}
</body>
    </html>
  );
}
