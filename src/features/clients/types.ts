export type ClientActionState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "success"; message: string };

export type ClientValues = {
  name: string;
  email: string;
  companyName: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  country: string;
  postalCode: string;
  taxId: string;
  notes: string;
};

export type ClientFilter =
  | "all"
  | "active"
  | "archived";

export const CLIENTS_PER_PAGE = 10;