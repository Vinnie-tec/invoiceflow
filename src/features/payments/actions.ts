"use server";

import { revalidatePath } from "next/cache";

import { prisma } from "@/lib/prisma";
import { runSerializable } from "@/lib/db/serializable";

import { requireWorkspace } from "@/features/organizations/queries";
import { publicInvoiceTokenWhere } from "./public-access";
import { invoiceTargetSchema } from "@/features/invoices/schemas";
import { parseMinorUnits } from "@/features/invoices/money";

import {
  createPaymentToken,
  createPaymentReference,
  hashPaymentToken,
  isValidPaymentToken,
  isValidPaymentReference,
  getAppUrl,
} from "./tokens";

import { paystackGateway, PAYSTACK_MIN_NGN_MINOR } from "./providers/paystack";

import { reconcilePaystackPayment } from "./reconciliation";

import {
  PaymentRuleError,
  type PaymentLinkState,
  type CheckoutActionState,
  type PaymentVerificationState,
} from "./types";

export async function generatePaymentLink(
  slug: string,
  target: unknown,
): Promise<PaymentLinkState> {
  const workspace = await requireWorkspace(slug, "invoices:send");

  const validated = invoiceTargetSchema.safeParse(target);

  if (!validated.success) {
    return {
      status: "error",
      message: "Invalid invoice reference.",
    };
  }

  const { id, version } = validated.data;
  const { organizationId, userId } = workspace;

  const token = createPaymentToken();

  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  let url: string;

  try {
    url = `${getAppUrl()}/pay/${token}`;

    await prisma.$transaction(async (tx) => {
      const updated = await tx.invoice.updateMany({
        where: {
          id,
          organizationId,
          version,

          status: {
            in: ["ISSUED", "PARTIALLY_PAID"],
          },
        },

        data: {
          paymentTokenHash: hashPaymentToken(token),
          paymentTokenExpiresAt: expiresAt,

          version: {
            increment: 1,
          },
        },
      });

      if (updated.count !== 1) {
        throw new PaymentRuleError(
          "Invoice is unavailable or has changed. Refresh and try again.",
        );
      }

      await tx.auditLog.create({
        data: {
          organizationId,
          actorUserId: userId,

          action: "INVOICE_PAYMENT_LINK_CREATED",
          entityType: "Invoice",
          entityId: id,

          metadata: {
            expiresAt: expiresAt.toISOString(),
            previousVersion: version,
            newVersion: version + 1,
          },
        },
      });
    });
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error("[Checkout preparation failed]", error);
    }

    return {
      status: "error",
      message:
        error instanceof PaymentRuleError
          ? error.message
          : "Unable to prepare your payment.",
    };
  }

  return {
    status: "success",
    message: "Payment link created successfully.",
    url,
  };
}

export async function initializeCheckout(
  token: unknown,
  amount: unknown,
): Promise<CheckoutActionState> {
  if (!isValidPaymentToken(token) || typeof amount !== "string") {
    return {
      status: "error",
      message: "Invalid payment request.",
    };
  }

  let amountMinor: bigint;

  try {
    amountMinor = parseMinorUnits(amount);
  } catch {
    return {
      status: "error",
      message: "Enter a valid payment amount.",
    };
  }

  if (amountMinor < PAYSTACK_MIN_NGN_MINOR) {
    return {
      status: "error",
      message: "The minimum card payment is ₦50.",
    };
  }

  const reference = createPaymentReference();

  let callbackUrl: string;

  try {
    callbackUrl = `${getAppUrl()}/pay/return`;
  } catch {
    return {
      status: "error",
      message: "Payment configuration is unavailable.",
    };
  }

  let paymentContext: {
    email: string;
    currency: string;
    settlementAccount: string;
  };

  try {
    paymentContext = await runSerializable(async (tx) => {
      const invoice = await tx.invoice.findFirst({
        where: {
          ...publicInvoiceTokenWhere(token),

          status: {
            in: ["ISSUED", "PARTIALLY_PAID"],
          },
        },

        include: {
          organization: {
            select: {
              paystackSubaccountCode: true,
              onlinePaymentsEnabled: true,
            },
          },
        },
      });

      if (!invoice) {
        throw new PaymentRuleError(
          "This payment link is unavailable or expired.",
        );
      }

      if (invoice.currency !== "NGN") {
        throw new PaymentRuleError(
          "Online payment is currently available for NGN invoices only.",
        );
      }

      if (!invoice.organization.onlinePaymentsEnabled) {
        throw new PaymentRuleError(
          "Online payments are currently disabled for this business.",
        );
      }

      const settlementAccount = invoice.organization.paystackSubaccountCode;

      if (!settlementAccount) {
        throw new PaymentRuleError(
          "This business has not configured online payments.",
        );
      }

      const balance = invoice.totalMinor - invoice.paidMinor;

      if (amountMinor > balance) {
        throw new PaymentRuleError(
          "Payment exceeds the current outstanding balance.",
        );
      }

      const remaining = balance - amountMinor;

      if (remaining > BigInt(0) && remaining < PAYSTACK_MIN_NGN_MINOR) {
        throw new PaymentRuleError(
          "Please pay the full balance or leave at least ₦50 outstanding.",
        );
      }

      const recentAttempts = await tx.payment.count({
        where: {
          organizationId: invoice.organizationId,
          invoiceId: invoice.id,

          createdAt: {
            gte: new Date(Date.now() - 60000),
          },
        },
      });

      if (recentAttempts >= 5) {
        throw new PaymentRuleError(
          "Too many payment attempts. Try again shortly.",
        );
      }

      const payment = await tx.payment.create({
        data: {
          organizationId: invoice.organizationId,
          invoiceId: invoice.id,
          provider: "PAYSTACK",
          reference,
          currency: invoice.currency,
          amountMinor,
          settlementAccount,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId: invoice.organizationId,

          action: "PAYMENT_INITIALIZED",
          entityType: "Invoice",
          entityId: invoice.id,

          metadata: {
            paymentId: payment.id,
            reference,
            amountMinor: amountMinor.toString(),
            currency: invoice.currency,
          },
        },
      });

      return {
        email: invoice.clientEmail,
        currency: invoice.currency,
        settlementAccount,
      };
    });
  } catch (error) {
    return {
      status: "error",

      message:
        error instanceof PaymentRuleError
          ? error.message
          : "Unable to prepare your payment.",
    };
  }

  try {
    const checkout = await paystackGateway.initialize({
      reference,
      email: paymentContext.email,
      currency: paymentContext.currency,
      settlementAccount: paymentContext.settlementAccount,
      amountMinor,
      callbackUrl,
    });

    return {
      status: "success",
      message: "Checkout initialized.",
      checkoutUrl: checkout.checkoutUrl,
    };
  } catch {
    // A network failure does not prove that Paystack
    // failed to create the transaction.
    try {
      await prisma.payment.updateMany({
        where: {
          reference,
          status: "PENDING",
        },

        data: {
          status: "INITIALIZATION_UNKNOWN",
        },
      });
    } catch {
      console.error(
        "Unable to update payment initialization state.",
        reference,
      );
    }

    return {
      status: "error",
      message:
        "Unable to open checkout. If you completed a payment, do not pay again until it has been verified.",
    };
  }
}

export async function verifyPayment(
  reference: unknown,
): Promise<PaymentVerificationState> {
  if (!isValidPaymentReference(reference)) {
    return {
      status: "error",
      message: "Invalid payment reference.",
    };
  }

  try {
    const payment = await prisma.payment.findUnique({
      where: { reference },

      select: {
        provider: true,
        status: true,
        unappliedMinor: true,
      },
    });

    if (!payment || payment.provider !== "PAYSTACK") {
      return {
        status: "error",
        message: "Payment reference is unavailable.",
      };
    }

    if (payment.status === "SUCCEEDED") {
      return {
        status: "success",
        message:
          payment.unappliedMinor > BigInt(0)
            ? "Payment received. An excess amount requires merchant review."
            : "Your payment has already been confirmed.",
      };
    }

    const verified = await paystackGateway.verify(reference);

    if (verified.reference !== reference) {
      return {
        status: "error",
        message: "Payment reference verification failed.",
      };
    }

    if (verified.status !== "success") {
      return {
        status: "error",
        message:
          "Payment has not been confirmed. Check your transaction before trying again.",
      };
    }

    const result = await reconcilePaystackPayment(verified);

    const basePath = `/dashboard/${result.slug}`;

    revalidatePath(basePath);
    revalidatePath(`${basePath}/invoices`);
    revalidatePath(`${basePath}/invoices/${result.invoiceId}`);
    revalidatePath(`${basePath}/payments`);

    return {
      status: "success",

      message:
        result.unappliedMinor > BigInt(0)
          ? "Payment received. An excess amount requires merchant review."
          : "Your payment has been verified successfully.",
    };
  } catch (error) {
    return {
      status: "error",

      message:
        error instanceof PaymentRuleError
          ? error.message
          : "Unable to verify payment. Please try verification again.",
    };
  }
}
