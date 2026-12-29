import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://docnivo.in";
  const lastModified = new Date();
  return [
    { url: `${base}/invoice-validator`, lastModified, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/receipt-scanner`, lastModified, changeFrequency: "weekly", priority: 0.8 },

    { url: `${base}/ai-invoice-reader`, lastModified, changeFrequency: "weekly", priority: 0.8 },

    { url: `${base}/invoice-generator`, lastModified, changeFrequency: "weekly", priority: 0.8 },

    { url: base, lastModified, changeFrequency: "weekly", priority: 1.0 },
    { url: `${base}/merge-pdf`, lastModified, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/split-pdf`, lastModified, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/compress-pdf`, lastModified, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/jpg-to-pdf`, lastModified, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/about`, lastModified, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/privacy-policy`, lastModified, changeFrequency: "monthly", priority: 0.4 },
    { url: `${base}/terms`, lastModified, changeFrequency: "monthly", priority: 0.4 },
    { url: "https://docnivo.in/compress-pdf-to-100kb", lastModified: new Date() },
    { url: "https://docnivo.in/compress-pdf-to-200kb", lastModified: new Date() },
    { url: "https://docnivo.in/compress-pdf-to-500kb", lastModified: new Date() },
    { url: "https://docnivo.in/compress-pdf-to-1mb", lastModified: new Date() },
    { url: "https://docnivo.in/rotate-pdf", lastModified: new Date() },
    { url: "https://docnivo.in/delete-pdf-pages", lastModified: new Date() },
    { url: "https://docnivo.in/organize-pdf", lastModified: new Date() },
    { url: "https://docnivo.in/pdf-to-jpg", lastModified: new Date() },
    { url: "https://docnivo.in/compress-pdf-to-50kb", lastModified: new Date() },
    { url: "https://docnivo.in/merge-pdf-files", lastModified: new Date() },
    { url: "https://docnivo.in/split-pdf-pages", lastModified: new Date() },
    { url: "https://docnivo.in/images-to-pdf", lastModified: new Date() },
  ];
}