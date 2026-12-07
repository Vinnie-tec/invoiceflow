import type { Role } from "@/generated/prisma/enums";

export type WorkspaceSummary = {
  id: string;
  name: string;
  slug: string;
  defaultCurrency: string;
};

export type WorkspaceMembership = {
  role: Role;
  organization: WorkspaceSummary;
};