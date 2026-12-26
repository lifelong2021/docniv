import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://docnivo.in";
  const lastModified = new Date();
  return [
    { url: base, lastModified, changeFrequency: "weekly", priority: 1.0 },
    { url: `${base}/merge-pdf`, lastModified, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/split-pdf`, lastModified, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/compress-pdf`, lastModified, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/jpg-to-pdf`, lastModified, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/about`, lastModified, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/privacy-policy`, lastModified, changeFrequency: "monthly", priority: 0.4 },
    { url: `${base}/terms`, lastModified, changeFrequency: "monthly", priority: 0.4 },
  ];
}