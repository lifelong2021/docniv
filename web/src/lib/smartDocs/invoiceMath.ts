import type { InvoiceLineItem, InvoiceTotals } from "./types";

const SCALE = BigInt(10000); // 4-decimal internal precision; 2-decimal output

function parseDecimalToScaled(input: string | number | undefined, fallback = BigInt(0)): bigint {
  if (input === undefined || input === null) return fallback;
  const raw = String(input).trim().replace(/,/g, "");
  if (!raw || raw === "-" || raw === ".") return fallback;
  const neg = raw.startsWith("-");
  const clean = raw.replace(/^[+-]/, "");
  const [intPartRaw, fracPartRaw = ""] = clean.split(".");
  const intPart = (intPartRaw || "0").replace(/\D/g, "") || "0";
  const fracPadded = (fracPartRaw.replace(/\D/g, "") + "0000").slice(0, 4);
  const scaled = BigInt(intPart) * SCALE + BigInt(fracPadded);
  return neg ? -scaled : scaled;
}

function formatScaled(scaled: bigint, decimals = 2): string {
  const neg = scaled < BigInt(0);
  const abs = neg ? -scaled : scaled;
  if (decimals === 2) {
    const cents = (abs + BigInt(50)) / BigInt(100); // half-up to 2 decimals
    const whole = cents / BigInt(100);
    const rem = (cents % BigInt(100)).toString().padStart(2, "0");
    return `${neg ? "-" : ""}${whole.toString()}.${rem}`;
  }
  const whole = abs / SCALE;
  const frac = (abs % SCALE).toString().padStart(4, "0").slice(0, decimals);
  return `${neg ? "-" : ""}${whole.toString()}.${frac}`;
}

export function calculateLineItem(item: InvoiceLineItem): InvoiceLineItem {
  const qty = parseDecimalToScaled(item.quantity, BigInt(0));
  const rate = parseDecimalToScaled(item.unitPrice, BigInt(0));
  const subtotal = (qty * rate) / SCALE;

  const discVal = parseDecimalToScaled(item.discountValue, BigInt(0));
  let discountAmount = BigInt(0);
  if (item.discountMode === "percent") {
    discountAmount = (subtotal * discVal) / (SCALE * BigInt(100));
  } else {
    discountAmount = discVal;
  }
  if (discountAmount < BigInt(0)) discountAmount = BigInt(0);
  if (discountAmount > subtotal) discountAmount = subtotal;

  const taxable = subtotal - discountAmount;
  const ratePct = parseDecimalToScaled(item.taxRatePct, BigInt(0));
  const taxTotal = (taxable * ratePct) / (SCALE * BigInt(100));

  let cgst = BigInt(0);
  let sgst = BigInt(0);
  let igst = BigInt(0);

  if (item.taxMode === "gst_split") {
    cgst = taxTotal / BigInt(2);
    sgst = taxTotal - cgst;
  } else if (item.taxMode === "igst") {
    igst = taxTotal;
  }

  const lineTotal = taxable + taxTotal;

  return {
    ...item,
    lineSubtotal: formatScaled(subtotal, 2),
    discountAmount: formatScaled(discountAmount, 2),
    taxableAmount: formatScaled(taxable, 2),
    cgstAmount: formatScaled(cgst, 2),
    sgstAmount: formatScaled(sgst, 2),
    igstAmount: formatScaled(igst, 2),
    lineTotal: formatScaled(lineTotal, 2),
  };
}

export function calculateInvoiceTotals(
  items: InvoiceLineItem[],
  shippingCharges: string,
  autoRoundOff: boolean
): { computedItems: InvoiceLineItem[]; totals: InvoiceTotals } {
  let subtotal = BigInt(0);
  let totalDiscount = BigInt(0);
  let taxableSubtotal = BigInt(0);
  let cgstTotal = BigInt(0);
  let sgstTotal = BigInt(0);
  let igstTotal = BigInt(0);
  let taxTotal = BigInt(0);

  const computedItems = items.map((rawItem) => {
    const calc = calculateLineItem(rawItem);
    subtotal += parseDecimalToScaled(calc.lineSubtotal, BigInt(0));
    totalDiscount += parseDecimalToScaled(calc.discountAmount, BigInt(0));
    taxableSubtotal += parseDecimalToScaled(calc.taxableAmount, BigInt(0));
    cgstTotal += parseDecimalToScaled(calc.cgstAmount, BigInt(0));
    sgstTotal += parseDecimalToScaled(calc.sgstAmount, BigInt(0));
    igstTotal += parseDecimalToScaled(calc.igstAmount, BigInt(0));
    taxTotal += parseDecimalToScaled(calc.cgstAmount, BigInt(0)) + parseDecimalToScaled(calc.sgstAmount, BigInt(0)) + parseDecimalToScaled(calc.igstAmount, BigInt(0));
    return calc;
  });

  const shipping = parseDecimalToScaled(shippingCharges, BigInt(0));
  const rawGrand = taxableSubtotal + taxTotal + shipping;

  let roundOff = BigInt(0);
  let grandTotal = rawGrand;

  if (autoRoundOff) {
    const whole = (rawGrand + SCALE / BigInt(2)) / SCALE;
    const rounded = whole * SCALE;
    roundOff = rounded - rawGrand;
    grandTotal = rounded;
  }

  return {
    computedItems,
    totals: {
      subtotal: formatScaled(subtotal, 2),
      totalDiscount: formatScaled(totalDiscount, 2),
      taxableSubtotal: formatScaled(taxableSubtotal, 2),
      cgstTotal: formatScaled(cgstTotal, 2),
      sgstTotal: formatScaled(sgstTotal, 2),
      igstTotal: formatScaled(igstTotal, 2),
      taxTotal: formatScaled(taxTotal, 2),
      shippingCharges: formatScaled(shipping, 2),
      roundOff: formatScaled(roundOff, 2),
      grandTotal: formatScaled(grandTotal, 2),
    },
  };
}
