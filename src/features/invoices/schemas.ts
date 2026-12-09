import { z } from "zod";

import { CURRENCIES } from "../organizations/types";

const moneyInput = z
  .string()
  .trim()
  .regex(
    /^\d{1,10}(\.\d{1,2})?$/,
    "Enter a valid monetary amount.",
  );

const invoiceItemSchema = z.object({
  description: z
    .string()
    .trim()
    .min(1, "Enter a line item description.")
    .max(500),

  quantity: z
    .string()
    .trim()
    .regex(/^[1-9]\d{0,4}$/, "Enter a valid quantity."),

  unitPrice: moneyInput,
});

export const invoiceDraftSchema = z.object({
  clientId: z.uuid(),
  currency: z.enum(CURRENCIES),

  dueDate: z.iso.date().refine(
    (value) =>
      value >= "2000-01-01" &&
      value <= "9999-12-31",
    "Enter a supported payment due date.",
  ),

  discount: moneyInput,
  taxRate: moneyInput,
  notes: z.string().trim().max(2000),

  items: z
    .array(invoiceItemSchema)
    .min(1, "Add at least one line item.")
    .max(100),
});

export const invoiceTargetSchema = z.object({
  id: z.uuid(),
  version: z.int().min(1).max(2147483646),
});