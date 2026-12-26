import { LegalPageShell } from "@/components/LegalPageShell";

export default function TermsPage() {
  return (
    <LegalPageShell
      active="terms"
      badge="Terms of Use"
      title="Terms & Conditions"
      subtitle="Clear operating terms for using Docnivo utilities at docnivo.in under the laws of India."
      updatedLabel="Jurisdiction · Surat, Gujarat"
      highlights={[
        { label: "Ownership", value: "You Own Your Files" },
        { label: "Verification", value: "Inspect Before Submit" },
        { label: "Governing Law", value: "India (Surat, GJ)" },
      ]}
      sections={[
        {
          num: "01",
          title: "Acceptable Use & File Rights",
          highlight: "Your Responsibility",
          body: "You confirm you have the right to process and convert any PDF or image you load into Docnivo, and you agree not to use the site for unlawful activity.",
        },
        {
          num: "02",
          title: "Output Verification",
          highlight: "Quality Check",
          body: "Always preview compressed, merged, or converted PDFs—especially official forms, signatures, and scanned IDs—before uploading them to government or institutional portals.",
        },
        {
          num: "03",
          title: "Availability & Jurisdiction",
          highlight: "Surat, Gujarat",
          body: "Services are provided as-is without warranties of uninterrupted availability. Disputes are governed by Indian law with jurisdiction in Surat, Gujarat.",
        },
      ]}
    />
  );
}