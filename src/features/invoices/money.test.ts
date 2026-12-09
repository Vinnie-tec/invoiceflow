import { describe, expect, it } from "vitest";

import {
  parseMinorUnits,
  calculateInvoice,
  minorToMajor,
} from "./money";

const items = [
  {
    description: "Product design",
    quantity: "2",
    unitPrice: "50000",
  },
  {
    description: "Consultation",
    quantity: "1",
    unitPrice: "25000",
  },
];

describe("Invoice money engine", () => {
  it("converts decimal prices into exact minor units", () => {
    expect(parseMinorUnits("1000.50")).toBe(BigInt(100050));
    expect(parseMinorUnits("0.10")).toBe(BigInt(10));
    expect(parseMinorUnits("0.01")).toBe(BigInt(1));
  });

  it("converts minor units back to decimal strings", () => {
    expect(minorToMajor(BigInt(100050))).toBe("1000.50");
  });

  it("calculates discounts before tax", () => {
    const result = calculateInvoice({
      items,
      discount: "5000",
      taxRate: "7.5",
    });

    expect(result.subtotalMinor).toBe(BigInt(12500000));
    expect(result.discountMinor).toBe(BigInt(500000));
    expect(result.taxMinor).toBe(BigInt(900000));
    expect(result.totalMinor).toBe(BigInt(12900000));
  });

  it("rounds half a minor unit upward", () => {
    const result = calculateInvoice({
      items: [
        {
          description: "Test item",
          quantity: "1",
          unitPrice: "0.10",
        },
      ],
      discount: "0",
      taxRate: "5",
    });

    expect(result.taxMinor).toBe(BigInt(1));
    expect(result.totalMinor).toBe(BigInt(11));
  });

  it("rejects a discount greater than the subtotal", () => {
    expect(() =>
      calculateInvoice({
        items,
        discount: "150000",
        taxRate: "0",
      }),
    ).toThrow();
  });

  it("rejects invalid decimal precision", () => {
    expect(() => parseMinorUnits("10.123")).toThrow();
  });

  it("rejects negative prices", () => {
    expect(() => parseMinorUnits("-100")).toThrow();
  });

  it("rejects invalid quantities", () => {
    expect(() =>
      calculateInvoice({
        items: [
          {
            description: "Test",
            quantity: "0",
            unitPrice: "100",
          },
        ],
        discount: "0",
        taxRate: "0",
      }),
    ).toThrow();
  });

  it("rejects tax above 100 percent", () => {
    expect(() =>
      calculateInvoice({
        items,
        discount: "0",
        taxRate: "101",
      }),
    ).toThrow();
  });

  it("rejects invoices with no items", () => {
    expect(() =>
      calculateInvoice({
        items: [],
        discount: "0",
        taxRate: "0",
      }),
    ).toThrow();
  });
});