"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";

import { prisma } from "@/lib/prisma";

import {
  requireWorkspace,
} from "@/features/organizations/queries";

import { paystackGateway } from "./providers/paystack";

import {
  reconcilePaystackPayment,
} from "./reconciliation";

import type { PaymentRefreshState } from "./types";

export async function refreshWorkspacePayment(
  slug: string,
  paymentId: unknown,
): Promise<PaymentRefreshState> {
  const workspace = await requireWorkspace(
    slug,
    "payments:reconcile",
  );

  const validated = z.uuid().safeParse(paymentId);

  if (!validated.success) {
    return {
      status: "error",
      message: "Invalid payment reference.",
    };
  }

  const payment = await prisma.payment.findFirst({
    where: {
      id: validated.data,
      organizationId: workspace.organizationId,
      provider: "PAYSTACK",
    },
  });

  if (!payment) {
    return {
      status: "error",
      message: "Payment unavailable.",
    };
  }

  if (payment.status === "SUCCEEDED") {
    return {
      status: "success",
      message: "This payment is already reconciled.",
    };
  }

  const basePath =
    `/dashboard/${workspace.organization.slug}`;

  try {
    const verified = await paystackGateway.verify(
      payment.reference,
    );

    if (
      verified.reference !== payment.reference ||
      verified.currency !== payment.currency ||
      verified.amountMinor !== payment.amountMinor ||
      verified.environment !== "test"
    ) {
      return {
        status: "error",
        message: "Payment verification mismatch.",
      };
    }

    if (verified.status === "success") {
      const result =
        await reconcilePaystackPayment(verified);

      await prisma.webhookEvent.updateMany({
        where: {
          provider: "PAYSTACK",
          reference: payment.reference,
          eventType: "charge.success",
          amountMinor: payment.amountMinor,
          currency: payment.currency,

          status: {
            not: "PROCESSED",
          },
        },

        data: {
          status: "PROCESSED",
          processedAt: new Date(),
          lastError: null,
        },
      });

      revalidatePath(basePath);
      revalidatePath(`${basePath}/payments`);
      revalidatePath(`${basePath}/invoices`);

      revalidatePath(
        `${basePath}/invoices/${payment.invoiceId}`,
      );

      return {
        status: "success",

        message:
          result.unappliedMinor > BigInt(0)
            ? "Payment confirmed. Excess funds require review."
            : "Payment successfully reconciled.",
      };
    }

    if (
      verified.status === "failed" ||
      verified.status === "abandoned"
    ) {
      const nextStatus =
        verified.status === "failed"
          ? "FAILED"
          : "ABANDONED";

      await prisma.$transaction(async (tx) => {
        const updated = await tx.payment.updateMany({
          where: {
            id: payment.id,
            organizationId: workspace.organizationId,

            status: {
              notIn: ["SUCCEEDED", nextStatus],
            },
          },

          data: {
            status: nextStatus,
          },
        });

        if (updated.count === 1) {
          await tx.auditLog.create({
            data: {
              organizationId: workspace.organizationId,
              actorUserId: workspace.userId,

              action:
                nextStatus === "FAILED"
                  ? "PAYMENT_FAILED"
                  : "PAYMENT_ABANDONED",

              entityType: "Invoice",
              entityId: payment.invoiceId,

              metadata: {
                paymentId: payment.id,
                reference: payment.reference,
                providerStatus: verified.status,
              },
            },
          });
        }
      });

      const latest = await prisma.payment.findFirst({
        where: {
          id: payment.id,
          organizationId: workspace.organizationId,
        },

        select: {
          status: true,
        },
      });

      revalidatePath(`${basePath}/payments`);

      if (latest?.status === "SUCCEEDED") {
        return {
          status: "success",
          message: "Payment has been reconciled.",
        };
      }

      return {
        status: "info",

        message:
          nextStatus === "FAILED"
            ? "The provider reports a failed payment."
            : "The customer has not completed this payment.",
      };
    }

    if (verified.status === "reversed") {
      return {
        status: "error",
        message:
          "The provider reports a reversal. Manual investigation is required.",
      };
    }

    return {
      status: "info",
      message:
        "Payment has not been confirmed yet.",
    };
  } catch {
    return {
      status: "error",
      message:
        "Unable to verify the payment. Please try again.",
    };
  }
}