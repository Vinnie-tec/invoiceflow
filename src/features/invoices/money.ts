import type { InvoiceDraftInput } from "./types";

const ZERO = BigInt(0);
const HUNDRED = BigInt(100);
const BASIS_POINTS = BigInt(10000);

export const MAX_INVOICE_MINOR = BigInt("1000000000000");

export function parseMinorUnits(value: string): bigint {
  const normalized = value.trim();

  if (!/^\d{1,10}(\.\d{1,2})?$/.test(normalized)) {
    throw new Error(
      "Enter a valid non-negative amount with up to two decimal places.",
    );
  }

  const [whole, fraction = ""] = normalized.split(".");

  return BigInt(whole) * HUNDRED + BigInt(fraction.padEnd(2, "0"));
}

export function minorToMajor(value: bigint): string {
  const whole = value / HUNDRED;
  const fraction = value % HUNDRED;

  return `${whole}.${fraction.toString().padStart(2, "0")}`;
}

export function formatMoney(value: bigint, currency: string): string {
  const formatter = new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const whole = value / HUNDRED;

  const fraction = (value % HUNDRED).toString().padStart(2, "0");

  return formatter
    .formatToParts(whole)
    .map((part) => (part.type === "fraction" ? fraction : part.value))
    .join("");
}

function roundHalfUp(numerator: bigint, denominator: bigint): bigint {
  return (numerator + denominator / BigInt(2)) / denominator;
}

function parseQuantity(value: string): number {
  const normalized = value.trim();

  if (!/^[1-9]\d{0,4}$/.test(normalized)) {
    throw new Error("Quantity must be a positive whole number.");
  }

  const quantity = Number(normalized);

  if (quantity > 10000) {
    throw new Error("Quantity cannot exceed 10,000.");
  }

  return quantity;
}

export function calculateInvoice(
  input: Pick<InvoiceDraftInput, "items" | "discount" | "taxRate">,
) {
  if (input.items.length < 1 || input.items.length > 100) {
    throw new Error("An invoice must have 1–100 line items.");
  }

  const items = input.items.map((item, position) => {
    const quantity = parseQuantity(item.quantity);
    const unitPriceMinor = parseMinorUnits(item.unitPrice);

    const amountMinor = BigInt(quantity) * unitPriceMinor;

    return {
      description: item.description.trim(),
      quantity,
      unitPriceMinor,
      amountMinor,
      position,
    };
  });

  const subtotalMinor = items.reduce(
    (total, item) => total + item.amountMinor,
    ZERO,
  );

  if (subtotalMinor > MAX_INVOICE_MINOR) {
    throw new Error("Invoice amount exceeds the supported limit.");
  }

  const discountMinor = parseMinorUnits(input.discount);

  if (discountMinor > subtotalMinor) {
    throw new Error("Discount cannot exceed the subtotal.");
  }

  const taxRate = parseMinorUnits(input.taxRate);

  if (taxRate > BASIS_POINTS) {
    throw new Error("Tax rate must be between 0 and 100%.");
  }

  const taxableMinor = subtotalMinor - discountMinor;

  const taxMinor = roundHalfUp(taxableMinor * taxRate, BASIS_POINTS);

  const totalMinor = taxableMinor + taxMinor;

  if (totalMinor > MAX_INVOICE_MINOR) {
    throw new Error("Invoice total exceeds the supported limit.");
  }

  return {
    items,
    subtotalMinor,
    discountMinor,
    taxableMinor,
    taxRateBps: Number(taxRate),
    taxMinor,
    totalMinor,
  };
}
