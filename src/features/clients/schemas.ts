import { z } from "zod";

function optionalText(maxLength: number) {
  return z
    .string()
    .trim()
    .max(maxLength)
    .transform((value) => value || null);
}

export const clientSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Enter a valid client name.")
    .max(100),

  email: z
    .string()
    .trim()
    .max(254)
    .pipe(z.email("Enter a valid email address."))
    .transform((value) => value.toLowerCase()),

  companyName: optionalText(120),
  phone: optionalText(40),
  address: optionalText(500),
  city: optionalText(100),
  state: optionalText(100),
  country: optionalText(100),
  postalCode: optionalText(20),
  taxId: optionalText(100),
  notes: optionalText(2000),
});

export const clientTargetSchema = z.object({
  id: z.uuid(),
  version: z.int().min(1).max(2147483646),
});

export const clientStatusSchema =
  clientTargetSchema.extend({
    archived: z.boolean(),
  });

export type ClientInput = z.infer<typeof clientSchema>;