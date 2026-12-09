import type { Currency } from "../organizations/types";

export type InvoiceLineInput = {
  description: string;
  quantity: string;
  unitPrice: string;
};

export type InvoiceDraftInput = {
  clientId: string;
  currency: Currency;
  dueDate: string;
  discount: string;
  taxRate: string;
  notes: string;
  items: InvoiceLineInput[];
};

export type InvoiceClientOption = {
  id: string;
  name: string;
  email: string;
  companyName: string | null;
};

export type InvoiceTarget = {
  id: string;
  version: number;
};

export type InvoiceActionState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | {
      status: "success";
      message: string;
      id: string;
    };