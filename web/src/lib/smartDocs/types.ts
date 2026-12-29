export type ExtractionConfidence = "high" | "medium" | "low" | "none";

export interface SourceRegion {
  page: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ExtractedField<T extends string = string> {
  value: T | "Not Detected";
  confidence: number; // 0..1
  level: ExtractionConfidence;
  needsReview: boolean;
  source?: SourceRegion;
}

export type SmartDocCategory =
  | "invoice"
  | "receipt"
  | "quotation"
  | "purchase_order"
  | "proforma_invoice"
  | "credit_note"
  | "academic"
  | "application_form"
  | "general_business";

export type InvoiceStatus =
  | "Draft"
  | "Pending review"
  | "Approved"
  | "Sent"
  | "Partially paid"
  | "Paid"
  | "Overdue"
  | "Cancelled";

export interface InvoiceParty {
  name: string;
  address: string;
  gstinOrVat?: string;
  pan?: string;
  phone?: string;
  email?: string;
}

export interface InvoiceLineItem {
  id: string;
  description: string;
  hsnSac?: string;
  quantity: string;
  unitPrice: string;
  discountMode: "percent" | "fixed";
  discountValue: string;
  taxMode: "gst_split" | "igst" | "vat" | "none";
  taxRatePct: string;
  lineSubtotal: string;
  discountAmount: string;
  taxableAmount: string;
  cgstAmount: string;
  sgstAmount: string;
  igstAmount: string;
  lineTotal: string;
}

export interface BankDetails {
  accountHolder?: string;
  bankName?: string;
  accountNumber?: string;
  ifscOrSwift?: string;
  upiOrIban?: string;
}

export interface InvoiceTotals {
  subtotal: string;
  totalDiscount: string;
  taxableSubtotal: string;
  cgstTotal: string;
  sgstTotal: string;
  igstTotal: string;
  taxTotal: string;
  shippingCharges: string;
  roundOff: string;
  grandTotal: string;
}

export interface InvoiceDocument {
  docType: "invoice" | "quotation" | "purchase_order" | "proforma_invoice" | "credit_note";
  number: string;
  issueDate: string;
  dueDate?: string;
  currency: string;
  companyLogoDataUrl?: string;
  supplier: InvoiceParty;
  customer: InvoiceParty;
  items: InvoiceLineItem[];
  shippingCharges: string;
  autoRoundOff: boolean;
  paymentTerms?: string;
  paymentInstructions?: string;
  notes?: string;
  signatureText?: string;
  bankDetails?: BankDetails;
  status: InvoiceStatus;
  totals: InvoiceTotals;
}

export interface SmartDocumentCatalogItem {
  slug: string;
  title: string;
  category: "Smart Documents";
  summary: string;
  processingMode: "local-first" | "hybrid-opt-in";
  route: string;
}

export const SMART_DOCUMENTS_CATALOG: SmartDocumentCatalogItem[] = [
  { slug: "ai-document-reader", title: "AI Document Reader", category: "Smart Documents", summary: "Detect text vs. scanned PDFs, OCR in browser, and review structured fields.", processingMode: "local-first", route: "/ai-document-reader" },
  { slug: "ai-invoice-reader", title: "AI Invoice Extractor", category: "Smart Documents", summary: "Extract GSTIN, HSN/SAC, CGST/SGST/IGST, totals, and reusable templates.", processingMode: "hybrid-opt-in", route: "/ai-invoice-reader" },
  { slug: "receipt-scanner", title: "Receipt Scanner", category: "Smart Documents", summary: "Scan receipts with cleanup, OCR, and structured expense export.", processingMode: "local-first", route: "/receipt-scanner" },
  { slug: "invoice-generator", title: "Invoice Generator", category: "Smart Documents", summary: "Create invoices manually, from AI prompt, from PDF/scan, or from CSV/XLSX.", processingMode: "local-first", route: "/invoice-generator" },
  { slug: "invoice-validator", title: "Invoice Validator", category: "Smart Documents", summary: "Validate PDF/XML math, IDs, totals, and versioned rule sets.", processingMode: "local-first", route: "/invoice-validator" },
  { slug: "quotation-generator", title: "Quotation Generator", category: "Smart Documents", summary: "Build itemized quotes with deterministic tax math and live PDF preview.", processingMode: "local-first", route: "/quotation-generator" },
  { slug: "purchase-order-generator", title: "Purchase Order Generator", category: "Smart Documents", summary: "Issue POs with supplier details, shipping, and structured exports.", processingMode: "local-first", route: "/purchase-order-generator" },
  { slug: "proforma-invoice-generator", title: "Proforma Invoice Generator", category: "Smart Documents", summary: "Prepare proforma invoices with currency and tax controls.", processingMode: "local-first", route: "/proforma-invoice-generator" },
  { slug: "credit-note-generator", title: "Credit Note Generator", category: "Smart Documents", summary: "Generate credit notes referencing original invoices and tax adjustments.", processingMode: "local-first", route: "/credit-note-generator" },
  { slug: "invoice-to-excel", title: "Invoice PDF to Excel", category: "Smart Documents", summary: "Turn invoice tables into editable spreadsheets and XLSX downloads.", processingMode: "local-first", route: "/invoice-to-excel" },
  { slug: "pdf-to-json", title: "PDF to Structured JSON", category: "Smart Documents", summary: "Convert documents into validated JSON schemas with table review.", processingMode: "local-first", route: "/pdf-to-json" },
  { slug: "pdf-to-xml", title: "PDF to XML", category: "Smart Documents", summary: "Export structured document data as XML with editable preview.", processingMode: "local-first", route: "/pdf-to-xml" },
  { slug: "xml-to-pdf", title: "XML to PDF", category: "Smart Documents", summary: "Render structured XML invoices/documents into clean printable PDFs.", processingMode: "local-first", route: "/xml-to-pdf" },
  { slug: "invoice-comparison", title: "Invoice Comparison", category: "Smart Documents", summary: "Diff two invoices or PO vs. invoice line items and totals.", processingMode: "local-first", route: "/invoice-comparison" },
  { slug: "document-field-extractor", title: "Document Field Extractor", category: "Smart Documents", summary: "Extract custom key-value fields with confidence review.", processingMode: "local-first", route: "/document-field-extractor" },
  { slug: "expense-tracker", title: "Expense Tracker", category: "Smart Documents", summary: "Track recorded expenses, categories, and aging locally.", processingMode: "local-first", route: "/expense-tracker" },
  { slug: "smart-document-organizer", title: "Smart Document Organizer", category: "Smart Documents", summary: "Auto-tag, rename, and group documents by category and date.", processingMode: "local-first", route: "/smart-document-organizer" },
  { slug: "batch-document-processor", title: "Batch Document Processor", category: "Smart Documents", summary: "Run multi-step OCR, extraction, validation, and export pipelines.", processingMode: "local-first", route: "/batch-document-processor" },
];
