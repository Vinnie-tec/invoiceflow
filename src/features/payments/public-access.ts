import "server-only";

import type { Prisma } from "@/generated/prisma/client";

import { hashPaymentToken } from "./tokens";

export function publicInvoiceTokenWhere(
  token: string,
): Prisma.InvoiceWhereInput {
  const tokenHash = hashPaymentToken(token);
  const now = new Date();

  return {
    OR: [
      {
        paymentTokenHash: tokenHash,

        paymentTokenExpiresAt: {
          gt: now,
        },
      },

      {
        emailDeliveries: {
          some: {
            paymentTokenHash: tokenHash,

            paymentTokenExpiresAt: {
              gt: now,
            },

            status: {
              in: ["QUEUED", "ACCEPTED", "REVIEW"],
            },
          },
        },
      },
    ],
  };
}