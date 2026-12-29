import type { InvoiceDocument } from "./types";

function escapeCsv(val: unknown): string {
  const s = String(val ?? "");
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function escapeXml(val: unknown): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function triggerDownload(content: string | BlobPart, filename: string, mimeType: string): void {
  if (typeof window === "undefined") return;
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportJson(payload: unknown, filename = "docnivo-export.json"): void {
  triggerDownload(JSON.stringify(payload, null, 2), filename, "application/json;charset=utf-8");
}

export function exportInvoiceCsv(doc: InvoiceDocument, filename = "invoice.csv"): void {
  const headers = [
    "DocumentType",
    "Number",
    "IssueDate",
    "DueDate",
    "Currency",
    "SupplierName",
    "SupplierGSTIN",
    "CustomerName",
    "CustomerGSTIN",
    "ItemDescription",
    "HSN_SAC",
    "Quantity",
    "UnitPrice",
    "Discount",
    "TaxableAmount",
    "CGST",
    "SGST",
    "IGST",
    "LineTotal",
  ];
  const rows = doc.items.map((item) => [
    doc.docType,
    doc.number,
    doc.issueDate,
    doc.dueDate ?? "",
    doc.currency,
    doc.supplier.name,
    doc.supplier.gstinOrVat ?? "",
    doc.customer.name,
    doc.customer.gstinOrVat ?? "",
    item.description,
    item.hsnSac ?? "",
    item.quantity,
    item.unitPrice,
    item.discountAmount,
    item.taxableAmount,
    item.cgstAmount,
    item.sgstAmount,
    item.igstAmount,
    item.lineTotal,
  ]);
  const csv = [headers.map(escapeCsv).join(","), ...rows.map((r) => r.map(escapeCsv).join(","))].join("\r\n");
  triggerDownload(csv, filename, "text/csv;charset=utf-8");
}

export function exportInvoiceExcelXml(doc: InvoiceDocument, filename = "invoice-export.xls"): void {
  const itemRows = doc.items
    .map(
      (item) => `
      <Row>
        <Cell><Data ss:Type="String">${escapeXml(item.description)}</Data></Cell>
        <Cell><Data ss:Type="String">${escapeXml(item.hsnSac ?? "")}</Data></Cell>
        <Cell><Data ss:Type="Number">${escapeXml(item.quantity)}</Data></Cell>
        <Cell><Data ss:Type="Number">${escapeXml(item.unitPrice)}</Data></Cell>
        <Cell><Data ss:Type="Number">${escapeXml(item.discountAmount)}</Data></Cell>
        <Cell><Data ss:Type="Number">${escapeXml(item.taxableAmount)}</Data></Cell>
        <Cell><Data ss:Type="Number">${escapeXml(item.cgstAmount)}</Data></Cell>
        <Cell><Data ss:Type="Number">${escapeXml(item.sgstAmount)}</Data></Cell>
        <Cell><Data ss:Type="Number">${escapeXml(item.igstAmount)}</Data></Cell>
        <Cell><Data ss:Type="Number">${escapeXml(item.lineTotal)}</Data></Cell>
      </Row>`
    )
    .join("");

  const xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Worksheet ss:Name="Invoice">
    <Table>
      <Row>
        <Cell><Data ss:Type="String">Description</Data></Cell>
        <Cell><Data ss:Type="String">HSN/SAC</Data></Cell>
        <Cell><Data ss:Type="String">Qty</Data></Cell>
        <Cell><Data ss:Type="String">Unit Price</Data></Cell>
        <Cell><Data ss:Type="String">Discount</Data></Cell>
        <Cell><Data ss:Type="String">Taxable</Data></Cell>
        <Cell><Data ss:Type="String">CGST</Data></Cell>
        <Cell><Data ss:Type="String">SGST</Data></Cell>
        <Cell><Data ss:Type="String">IGST</Data></Cell>
        <Cell><Data ss:Type="String">Line Total</Data></Cell>
      </Row>
      ${itemRows}
      <Row>
        <Cell><Data ss:Type="String">Grand Total (${escapeXml(doc.currency)})</Data></Cell>
        <Cell ss:Index="10"><Data ss:Type="Number">${escapeXml(doc.totals.grandTotal)}</Data></Cell>
      </Row>
    </Table>
  </Worksheet>
</Workbook>`;
  triggerDownload(xml, filename, "application/vnd.ms-excel;charset=utf-8");
}

export function exportInvoiceDraftXml(doc: InvoiceDocument, filename = "invoice-draft-ubl.xml"): void {
  const linesXml = doc.items
    .map(
      (item, idx) => `
    <cac:InvoiceLine>
      <cbc:ID>${idx + 1}</cbc:ID>
      <cbc:InvoicedQuantity unitCode="EA">${escapeXml(item.quantity)}</cbc:InvoicedQuantity>
      <cbc:LineExtensionAmount currencyID="${escapeXml(doc.currency)}">${escapeXml(item.taxableAmount)}</cbc:LineExtensionAmount>
      <cac:Item>
        <cbc:Name>${escapeXml(item.description)}</cbc:Name>
      </cac:Item>
      <cac:Price>
        <cbc:PriceAmount currencyID="${escapeXml(doc.currency)}">${escapeXml(item.unitPrice)}</cbc:PriceAmount>
      </cac:Price>
    </cac:InvoiceLine>`
    )
    .join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Draft structured export generated by Docnivo. Not a verified tax/compliance filing. -->
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
  xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
  xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:ID>${escapeXml(doc.number)}</cbc:ID>
  <cbc:IssueDate>${escapeXml(doc.issueDate)}</cbc:IssueDate>
  <cbc:DocumentCurrencyCode>${escapeXml(doc.currency)}</cbc:DocumentCurrencyCode>
  <cac:AccountingSupplierParty>
    <cac:Party><cac:PartyName><cbc:Name>${escapeXml(doc.supplier.name)}</cbc:Name></cac:PartyName></cac:Party>
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    <cac:Party><cac:PartyName><cbc:Name>${escapeXml(doc.customer.name)}</cbc:Name></cac:PartyName></cac:Party>
  </cac:AccountingCustomerParty>${linesXml}
  <cac:LegalMonetaryTotal>
    <cbc:PayableAmount currencyID="${escapeXml(doc.currency)}">${escapeXml(doc.totals.grandTotal)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
</Invoice>`;
  triggerDownload(xml, filename, "application/xml;charset=utf-8");
}
