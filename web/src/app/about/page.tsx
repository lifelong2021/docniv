import { LegalPageShell } from "@/components/LegalPageShell";

export default function AboutPage() {
  return (
    <LegalPageShell
      active="about"
      badge="Zero-Backend Architecture"
      title="About Docnivo"
      subtitle="Browser-first PDF utilities engineered for speed, privacy, and predictable upload-portal size limits—without server queues or subscription walls."
      updatedLabel="Architecture · v1.0"
      highlights={[
        { label: "Execution", value: "100% In-Browser" },
        { label: "Backend Storage", value: "Zero File Uploads" },
        { label: "Compression", value: "Target KB/MB Binary Search" },
      ]}
      sections={[
        {
          num: "01",
          title: "Local-First Document Engine",
          highlight: "Client-Side",
          body: "Merge, split, rotate, reorder, extract, image-to-PDF, and target-size compression run inside your browser using pdf-lib, pdfjs-dist, fflate, and canvas rasterization.",
        },
        {
          num: "02",
          title: "Built for Real Application & Exam Portals",
          highlight: "Predictable Caps",
          body: "Target KB/MB compression iteratively balances raster resolution and JPEG quality so forms, ID packets, and certificates stay legible under strict file-size ceilings.",
        },
        {
          num: "03",
          title: "Fast Routes & Clean SEO",
          highlight: "Static Edge",
          body: "Dedicated tool routes, metadata, sitemaps, and instant workspace switching keep returning workflows fast on both desktop and mobile.",
        },
      ]}
    />
  );
}