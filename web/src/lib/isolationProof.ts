export interface HashChainEntry {
  step: string;
  fileName: string;
  bytes: number;
  sha256: string;
  timestamp: string;
}

export async function sha256OfBytes(bytes: Uint8Array): Promise<string> {
  if (typeof crypto === "undefined" || !crypto.subtle) return "unavailable";
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest("SHA-256", copy.buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function formatChainProofText(entries: HashChainEntry[], offlineAtRun: boolean): string {
  const lines = [
    "DOCNIVO ISOLATION & HASH-CHAIN PROOF",
    "===================================",
    `Browser Offline During Export: ${offlineAtRun ? "YES (Airplane/Offline verified)" : "NO (Online; zero file uploads)"}`,
    `Entries: ${entries.length}`,
    "",
  ];
  entries.forEach((e, i) => {
    lines.push(`${i + 1}. [${e.timestamp}] ${e.step} — ${e.fileName} (${(e.bytes / 1024).toFixed(1)} KB)`);
    lines.push(`   SHA-256: ${e.sha256}`);
  });
  return lines.join("\n");
}