import { z } from "zod";

export const webhookEnvelopeSchema = z.object({
  event: z.string().min(1).max(100),
});

export const chargeSuccessSchema = z.object({
  event: z.literal("charge.success"),

  data: z.object({
    reference: z.string().min(1).max(200),
    amount: z.int().positive(),
    currency: z.string().length(3),
    status: z.literal("success"),
    domain: z.enum(["test", "live"]),
  }),
});