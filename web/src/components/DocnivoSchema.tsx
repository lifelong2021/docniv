export function DocnivoSchema() {
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": "https://docnivo.in/#organization",
        name: "Docnivo",
        url: "https://docnivo.in",
        email: "docniv.app@gmail.com",
        address: {
          "@type": "PostalAddress",
          addressLocality: "Surat",
          addressRegion: "Gujarat",
          addressCountry: "IN",
        },
      },
      {
        "@type": "WebApplication",
        "@id": "https://docnivo.in/#webapp",
        name: "Docnivo PDF Studio",
        url: "https://docnivo.in",
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "Any",
        offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
        publisher: { "@id": "https://docnivo.in/#organization" },
      },
      {
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: "Are my PDFs uploaded to a server on Docnivo?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "No. Docnivo runs locally in your browser using client-side libraries with zero file uploads.",
            },
          },
          {
            "@type": "Question",
            name: "Can I compress a PDF to 100KB or 200KB for exam portals?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Yes. Use Docnivo's portal presets and compression controls to target sizes like 50KB, 100KB, 200KB, 500KB, and 1MB.",
            },
          },
        ],
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(graph) }}
    />
  );
}