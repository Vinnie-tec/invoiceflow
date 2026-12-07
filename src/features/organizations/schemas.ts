import { z } from "zod";

import { CURRENCIES } from "./types";

export const createOrganizationSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Business name must contain at least 2 characters.")
    .max(80, "Business name cannot exceed 80 characters."),

  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Workspace URL must contain at least 3 characters.")
    .max(50, "Workspace URL cannot exceed 50 characters.")
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Use only lowercase letters, numbers and single hyphens.",
    ),

  defaultCurrency: z.enum(CURRENCIES),
});

export type CreateOrganizationInput = z.infer<
  typeof createOrganizationSchema
>;