import { calculateInvoiceTotals } from "./invoiceMath";
import type { InvoiceDocument, InvoiceLineItem } from "./types";

export type ValidationSeverity = "passed" | "warning" | "error";

export interface ValidationFinding {
  id: string;
  severity: ValidationSeverity;
  code: string;
  title: string;
  detail: string;
  remediation: string;
}

export interface InvoiceValidationReport {
  rulesetVersion: string;
  scopeDisclaimer: string;
  sourceFormat: "json" | "xml" | "text";
  summary: {
    passedCount: number;
    warningCount: number;
    errorCount: number;
  };
  passed: ValidationFinding[];
  warnings: ValidationFinding[];
  errors: ValidationFinding[];
}

const GSTIN_REGEX = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PAN_REGEX = /^[A-Z]{5}\d{4}[A-Z]$/;
const CURRENCY_REGEX = /^[A-Z]{3}$/;

function parseNum(v: string | undefined): number | null {
  if (!v) return null;
  const n = Number(String(v).replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : null;
}

function addFinding(
  bucket: ValidationFinding[],
  finding: ValidationFinding
): void {
  bucket.push(finding);
}

export function validateInvoicePayload(params: {
  rawInput: string;
  seenInvoiceKeys?: string[];
}): InvoiceValidationReport {
  const passed: ValidationFinding[] = [];
  const warnings: ValidationFinding[] = [];
  const errors: ValidationFinding[] = [];
  const seen = new Set((params.seenInvoiceKeys ?? []).map((k) => k.trim().toUpperCase()).filter(Boolean));

  const trimmed = params.rawInput.trim();
  let sourceFormat: "json" | "xml" | "text" = "text";
  let parsedDoc: InvoiceDocument | null = null;

  if (!trimmed) {
    addFinding(errors, {
      id: "empty-input",
      severity: "error",
      code: "EMPTY_INPUT",
      title: "Empty invoice payload",
      detail: "No JSON, XML, or structured text was provided for inspection.",
      remediation: "Paste a JSON invoice export, UBL/XML draft, or key-value text and re-run.",
    });
  } else if (trimmed.startsWith("{")) {
    sourceFormat = "json";
    try {
      const obj = JSON.parse(trimmed) as Partial<InvoiceDocument>;
      if (typeof obj !== "object" || obj === null) {
        throw new Error("Root JSON value is not an object.");
      }
      addFinding(passed, {
        id: "json-parse",
        severity: "passed",
        code: "STRUCT_JSON_OK",
        title: "Valid JSON structure",
        detail: "Payload parsed cleanly as a JSON object.",
        remediation: "No action required.",
      });
      parsedDoc = obj as InvoiceDocument;
    } catch (err) {
      addFinding(errors, {
        id: "json-parse-err",
        severity: "error",
        code: "STRUCT_JSON_INVALID",
        title: "Malformed JSON",
        detail: err instanceof Error ? err.message : "Unable to parse JSON.",
        remediation: "Fix syntax/quoting errors or validate as XML/text.",
      });
    }
  } else if (trimmed.startsWith("<")) {
    sourceFormat = "xml";
    const hasRootInvoice = /<(?:\w+:)?Invoice\b/i.test(trimmed);
    const hasClosingTag = /<\/(?:\w+:)?Invoice>/i.test(trimmed);
    if (!hasRootInvoice) {
      addFinding(errors, {
        id: "xml-root",
        severity: "error",
        code: "XML_MISSING_ROOT",
        title: "Missing Invoice root element",
        detail: "XML input does not contain an Invoice root element.",
        remediation: "Provide a UBL/XML invoice document with a valid Invoice root tag.",
      });
    } else {
      addFinding(passed, {
        id: "xml-root-ok",
        severity: "passed",
        code: "XML_ROOT_OK",
        title: "Invoice XML root detected",
        detail: hasClosingTag
          ? "Found opening and closing Invoice tags."
          : "Found opening Invoice tag; verify closing tag in full schema parser.",
        remediation: "No action required.",
      });
    }

    const idMatch = trimmed.match(/<(?:cbc:)?ID>([^<]+)<\/(?:cbc:)?ID>/i);
    const currMatch = trimmed.match(/currencyID="([A-Z]{3})"/i) || trimmed.match(/<(?:cbc:)?DocumentCurrencyCode>([A-Z]{3})<\/(?:cbc:)?DocumentCurrencyCode>/i);
    const totalMatch = trimmed.match(/<(?:cbc:)?PayableAmount[^>]*>([^<]+)<\/(?:cbc:)?PayableAmount>/i);

    parsedDoc = {
      docType: "invoice",
      number: idMatch?.[1]?.trim() || "",
      issueDate: "",
      currency: currMatch?.[1]?.toUpperCase() || "",
      supplier: { name: "Not Detected", address: "Not Detected" },
      customer: { name: "Not Detected", address: "Not Detected" },
      items: [],
      shippingCharges: "0.00",
      autoRoundOff: false,
      status: "Draft",
      totals: {
        subtotal: "0.00",
        totalDiscount: "0.00",
        taxableSubtotal: "0.00",
        cgstTotal: "0.00",
        sgstTotal: "0.00",
        igstTotal: "0.00",
        taxTotal: "0.00",
        shippingCharges: "0.00",
        roundOff: "0.00",
        grandTotal: totalMatch?.[1]?.trim() || "0.00",
      },
    };
  } else {
    sourceFormat = "text";
    const numMatch = trimmed.match(/(?:invoice\s*(?:no|#|number)?[:\s-]*)([A-Z0-9/-]{2,})/i);
    const currMatch = trimmed.match(/\b([A-Z]{3})\b/);
    parsedDoc = {
      docType: "invoice",
      number: numMatch?.[1]?.trim() || "",
      issueDate: "",
      currency: currMatch?.[1]?.toUpperCase() || "",
      supplier: { name: "Not Detected", address: "Not Detected" },
      customer: { name: "Not Detected", address: "Not Detected" },
      items: [],
      shippingCharges: "0.00",
      autoRoundOff: false,
      status: "Draft",
      totals: {
        subtotal: "0.00",
        totalDiscount: "0.00",
        taxableSubtotal: "0.00",
        cgstTotal: "0.00",
        sgstTotal: "0.00",
        igstTotal: "0.00",
        taxTotal: "0.00",
        shippingCharges: "0.00",
        roundOff: "0.00",
        grandTotal: "0.00",
      },
    };
    addFinding(warnings, {
      id: "text-format",
      severity: "warning",
      code: "UNSTRUCTURED_TEXT",
      title: "Unstructured text input",
      detail: "Line-item arithmetic cannot be verified from plain text alone.",
      remediation: "Export JSON or XML from Invoice Generator for full line-item math checks.",
    });
  }

  if (parsedDoc) {
    // Required identifiers
    const invNum = String(parsedDoc.number ?? "").trim();
    if (!invNum || invNum === "Not Detected") {
      addFinding(errors, {
        id: "req-number",
        severity: "error",
        code: "MISSING_INVOICE_NUMBER",
        title: "Missing invoice number",
        detail: "No invoice identifier was found.",
        remediation: "Populate a unique invoice number before issuing.",
      });
    } else {
      addFinding(passed, {
        id: "req-number-ok",
        severity: "passed",
        code: "INVOICE_NUMBER_PRESENT",
        title: "Invoice number present",
        detail: `Detected identifier: ${invNum}`,
        remediation: "No action required.",
      });

      const normKey = invNum.toUpperCase();
      if (seen.has(normKey)) {
        addFinding(warnings, {
          id: "dup-invoice",
          severity: "warning",
          code: "DUPLICATE_INVOICE_KEY",
          title: "Potential duplicate invoice number",
          detail: `Invoice "${invNum}" matches a previously recorded key in your local check history.`,
          remediation: "Confirm whether this is a duplicate upload, credit note, or reissue.",
        });
      }
    }

    // Currency check
    const curr = String(parsedDoc.currency ?? "").trim().toUpperCase();
    if (!curr || !CURRENCY_REGEX.test(curr)) {
      addFinding(warnings, {
        id: "currency-code",
        severity: "warning",
        code: "INVALID_CURRENCY",
        title: "Missing or non-ISO currency code",
        detail: `Currency value "${curr || "empty"}" is not a 3-letter ISO code.`,
        remediation: "Use a 3-letter ISO currency code such as INR, USD, or EUR.",
      });
    } else {
      addFinding(passed, {
        id: "currency-ok",
        severity: "passed",
        code: "CURRENCY_ISO_OK",
        title: "ISO currency code valid",
        detail: `Currency: ${curr}`,
        remediation: "No action required.",
      });
    }

    // Optional GSTIN / PAN format checks when supplied
    const supplierGstin = parsedDoc.supplier?.gstinOrVat?.trim().toUpperCase();
    if (supplierGstin && supplierGstin !== "NOT DETECTED") {
      if (!GSTIN_REGEX.test(supplierGstin)) {
        addFinding(errors, {
          id: "gstin-format",
          severity: "error",
          code: "INVALID_GSTIN_FORMAT",
          title: "Invalid supplier GSTIN format",
          detail: `"${supplierGstin}" does not match the 15-character GSTIN pattern.`,
          remediation: "Verify state code, PAN segment, and check digit against official records.",
        });
      } else {
        addFinding(passed, {
          id: "gstin-ok",
          severity: "passed",
          code: "GSTIN_FORMAT_OK",
          title: "Supplier GSTIN format valid",
          detail: `Format check passed for ${supplierGstin}.`,
          remediation: "No action required.",
        });
      }
    }

    const supplierPan = parsedDoc.supplier?.pan?.trim().toUpperCase();
    if (supplierPan && supplierPan !== "NOT DETECTED" && !PAN_REGEX.test(supplierPan)) {
      addFinding(warnings, {
        id: "pan-format",
        severity: "warning",
        code: "INVALID_PAN_FORMAT",
        title: "Unusual PAN format",
        detail: `"${supplierPan}" does not match standard 10-character PAN syntax.`,
        remediation: "Confirm PAN characters before filing.",
      });
    }

    // Payment instructions check
    const hasPayment = Boolean(
      parsedDoc.paymentInstructions?.trim() ||
        parsedDoc.paymentTerms?.trim() ||
        parsedDoc.bankDetails?.accountNumber?.trim()
    );
    if (!hasPayment) {
      addFinding(warnings, {
        id: "missing-payment",
        severity: "warning",
        code: "MISSING_PAYMENT_INFO",
        title: "Missing payment details",
        detail: "No bank account, payment terms, or payment instructions were found.",
        remediation: "Add payment terms or bank remittance details if required by buyers.",
      });
    }

    // Deterministic arithmetic check for JSON invoices with items
    if (sourceFormat === "json" && Array.isArray(parsedDoc.items) && parsedDoc.items.length > 0) {
      const { totals: expected } = calculateInvoiceTotals(
        parsedDoc.items as InvoiceLineItem[],
        String(parsedDoc.shippingCharges ?? "0.00"),
        Boolean(parsedDoc.autoRoundOff)
      );
      const actualGrand = parseNum(parsedDoc.totals?.grandTotal);
      const expectedGrand = parseNum(expected.grandTotal);

      if (actualGrand === null || expectedGrand === null) {
        addFinding(errors, {
          id: "total-parse",
          severity: "error",
          code: "TOTAL_NOT_NUMERIC",
          title: "Non-numeric grand total",
          detail: "Invoice grand total could not be parsed as a number.",
          remediation: "Ensure totals.grandTotal is a valid decimal string.",
        });
      } else if (Math.abs(actualGrand - expectedGrand) > 0.02) {
        addFinding(errors, {
          id: "math-mismatch",
          severity: "error",
          code: "TOTAL_MISMATCH",
          title: "Subtotal / tax / grand total mismatch",
          detail: `Reported grand total ${actualGrand.toFixed(2)} differs from deterministic calculation ${expectedGrand.toFixed(2)}.`,
          remediation: "Recalculate line discounts, tax splits, shipping, and round-off in Invoice Generator.",
        });
      } else {
        addFinding(passed, {
          id: "math-ok",
          severity: "passed",
          code: "ARITHMETIC_CONSISTENT",
          title: "Line-item and grand total math consistent",
          detail: `Verified grand total: ${expected.grandTotal}`,
          remediation: "No action required.",
        });
      }
    }
  }

  return {
    rulesetVersion: "docnivo-inv-tech-v1.0.0",
    scopeDisclaimer:
      "Technical validation only. A passing report does NOT verify supplier authenticity, prevent fraud, or certify legal/tax compliance.",
    sourceFormat,
    summary: {
      passedCount: passed.length,
      warningCount: warnings.length,
      errorCount: errors.length,
    },
    passed,
    warnings,
    errors,
  };
}
