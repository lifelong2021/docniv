import { PDFDocument } from "pdf-lib";

export interface PortalPresetRule {
  id: string;
  label: string;
  maxBytes: number;
  requireUnencrypted: boolean;
  requireCleanMetadata: boolean;
}

export const PORTAL_RULES: PortalPresetRule[] = [
  { id: "exam-200kb", label: "Exam / Form (<= 200 KB)", maxBytes: 200 * 1024, requireUnencrypted: true, requireCleanMetadata: true },
  { id: "portal-500kb", label: "Portal Upload (<= 500 KB)", maxBytes: 500 * 1024, requireUnencrypted: true, requireCleanMetadata: false },
  { id: "packet-1mb", label: "Packet (<= 1 MB)", maxBytes: 1024 * 1024, requireUnencrypted: true, requireCleanMetadata: false },
  { id: "packet-2mb", label: "Packet (<= 2 MB)", maxBytes: 2 * 1024 * 1024, requireUnencrypted: true, requireCleanMetadata: false },
];

export interface ComplianceCheckItem {
  label: string;
  passed: boolean;
  detail: string;
}

export interface PdfAuditReport {
  fileName: string;
  byteLength: number;
  pageCount: number;
  sha256: string;
  encrypted: boolean;
  hasMetadata: boolean;
  checks: ComplianceCheckItem[];
}

export async function computeSha256Hex(bytes: Uint8Array): Promise<string> {
  if (typeof crypto === "undefined" || !crypto.subtle) return "unavailable";
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest("SHA-256", copy.buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function auditPdfLocally(
  fileName: string,
  bytes: Uint8Array,
  rule: PortalPresetRule
): Promise<PdfAuditReport> {
  const sha256 = await computeSha256Hex(bytes);
  let pageCount = 0;
  let encrypted = false;
  let hasMetadata = false;

  try {
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    pageCount = doc.getPageCount();
    encrypted = Boolean((doc as unknown as { isEncrypted?: boolean }).isEncrypted);
    hasMetadata = Boolean(
      doc.getTitle() || doc.getAuthor() || doc.getSubject() || (doc.getKeywords()?.length ?? 0)
    );
  } catch {
    encrypted = true;
  }

  const sizeKb = (bytes.length / 1024).toFixed(1);
  const capKb = (rule.maxBytes / 1024).toFixed(0);

  const checks: ComplianceCheckItem[] = [
    {
      label: "File size ceiling",
      passed: bytes.length <= rule.maxBytes,
      detail: `${sizeKb} KB vs ${capKb} KB limit`,
    },
    {
      label: "Encryption check",
      passed: !rule.requireUnencrypted || !encrypted,
      detail: encrypted ? "Password/encryption detected" : "Unencrypted / portal-ready",
    },
    {
      label: "Metadata hygiene",
      passed: !rule.requireCleanMetadata || !hasMetadata,
      detail: hasMetadata ? "Author/Title/Subject tags present" : "No hidden tags detected",
    },
  ];

  return {
    fileName,
    byteLength: bytes.length,
    pageCount,
    sha256,
    encrypted,
    hasMetadata,
    checks,
  };
}

export function buildVerificationReceiptText(report: PdfAuditReport, ruleLabel: string): string {
  return [
    "DOCNIVO LOCAL VERIFICATION RECEIPT",
    "---------------------------------",
    `File: ${report.fileName}`,
    `Size: ${(report.byteLength / 1024).toFixed(1)} KB (${report.byteLength} bytes)`,
    `Pages: ${report.pageCount}`,
    `Rule: ${ruleLabel}`,
    `SHA-256: ${report.sha256}`,
    `Generated: ${new Date().toISOString()}`,
    "Engine: 100% client-side (zero server uploads)",
  ].join("\n");
}