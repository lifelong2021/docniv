import { LegalPageShell } from "@/components/LegalPageShell";

export default function PrivacyPolicyPage() {
  return (
    <LegalPageShell
      active="privacy"
      badge="Privacy First"
      title="Privacy Policy"
      subtitle="Your documents stay on your device. Docnivo is designed so PDF transformations happen in-memory without silent server retention."
      updatedLabel="Effective · December 2026"
      highlights={[
        { label: "Document Uploads", value: "None by Default" },
        { label: "Recent Jobs", value: "Local Browser Only" },
        { label: "Support Contact", value: "docniv.app@gmail.com" },
      ]}
      sections={[
        {
          num: "01",
          title: "No Cloud Document Queues",
          highlight: "In-Memory",
          body: "Files selected for merging, splitting, organizing, converting, or compressing are processed locally in your active browser tab rather than persisted on a remote database.",
        },
        {
          num: "02",
          title: "Local History & Preferences",
          highlight: "User Controlled",
          body: "Recent job metadata and workspace preferences stay in your browser storage and can be cleared at any time from your browser or workspace controls.",
        },
        {
          num: "03",
          title: "Support Emails",
          highlight: "Minimal Scope",
          body: "If you write to docniv.app@gmail.com, your email is used solely to reply to your support or compliance request.",
        },
      ]}
    />
  );
}