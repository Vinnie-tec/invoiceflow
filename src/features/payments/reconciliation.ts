import "server-only";

import { runSerializable } from "@/lib/db/serializable";

import { PaymentRuleError } from "./types";

import type {
  VerifiedPayment,
} from "./providers/types";

const ZERO = BigInt(0);

export async function reconcilePaystackPayment(
  verified: VerifiedPayment,
) {
  if (
    verified.status !== "success" ||
    verified.environment !== "test" ||
    verified.amountMinor <= ZERO
  ) {
    throw new PaymentRuleError(
      "The provider has not confirmed a successful test payment.",
    );
  }

  return runSerializable(async (tx) => {
    const payment = await tx.payment.findUnique({
      where: {
        reference: verified.reference,
      },

      include: {
        invoice: true,

        organization: {
          select: {
            slug: true,
          },
        },
      },
    });

    if (!payment || payment.provider !== "PAYSTACK") {
      throw new PaymentRuleError(
        "Payment reference is unavailable.",
      );
    }

    if (
      payment.amountMinor !== verified.amountMinor ||
      payment.currency !== verified.currency ||
      payment.invoice.currency !== verified.currency
    ) {
      throw new PaymentRuleError(
        "Payment verification mismatch. Contact support.",
      );
    }

    // A previously reconciled payment must never
    // increase the invoice balance again.
    if (payment.status === "SUCCEEDED") {
      return {
        alreadyProcessed: true,
        invoiceId: payment.invoiceId,
        slug: payment.organization.slug,
        allocatedMinor: payment.allocatedMinor,
        unappliedMinor: payment.unappliedMinor,
      };
    }

    const invoice = payment.invoice;

    const outstanding =
      invoice.totalMinor - invoice.paidMinor;

    const payable =
      (invoice.status === "ISSUED" ||
        invoice.status === "PARTIALLY_PAID") &&
      outstanding > ZERO;

    const allocatedMinor = payable
      ? verified.amountMinor > outstanding
        ? outstanding
        : verified.amountMinor
      : ZERO;

    const unappliedMinor =
      verified.amountMinor - allocatedMinor;

    const nextPaidMinor =
      invoice.paidMinor + allocatedMinor;

    const nextStatus =
      allocatedMinor === ZERO
        ? invoice.status
        : nextPaidMinor === invoice.totalMinor
          ? "PAID"
          : "PARTIALLY_PAID";

    const claimed = await tx.payment.updateMany({
      where: {
        id: payment.id,
        organizationId: payment.organizationId,

        status: {
          not: "SUCCEEDED",
        },
      },

      data: {
        status: "SUCCEEDED",
        allocatedMinor,
        unappliedMinor,
        verifiedAt: new Date(),
      },
    });

    if (claimed.count !== 1) {
      throw new Error("Payment state changed.");
    }

    if (allocatedMinor > ZERO) {
      await tx.invoice.update({
        where: {
          organizationId_id: {
            organizationId: payment.organizationId,
            id: payment.invoiceId,
          },
        },

        data: {
          paidMinor: nextPaidMinor,
          status: nextStatus,

          version: {
            increment: 1,
          },
        },
      });
    }

    await tx.auditLog.create({
      data: {
        organizationId: payment.organizationId,
        action: "PAYMENT_RECONCILED",

        entityType: "Invoice",
        entityId: invoice.id,

        metadata: {
          paymentId: payment.id,
          reference: payment.reference,
          currency: payment.currency,

          receivedMinor:
            verified.amountMinor.toString(),

          allocatedMinor:
            allocatedMinor.toString(),

          unappliedMinor:
            unappliedMinor.toString(),

          before: {
            status: invoice.status,
            paidMinor: invoice.paidMinor.toString(),
            version: invoice.version,
          },

          after: {
            status: nextStatus,
            paidMinor: nextPaidMinor.toString(),
            version:
              invoice.version +
              (allocatedMinor > ZERO ? 1 : 0),
          },
        },
      },
    });

    return {
      alreadyProcessed: false,
      invoiceId: payment.invoiceId,
      slug: payment.organization.slug,
      allocatedMinor,
      unappliedMinor,
    };
  });
}