import "server-only";

import { prisma } from "@/lib/prisma";

import { paystackGateway } from "../providers/paystack";

import {
  reconcilePaystackPayment,
} from "../reconciliation";

const MAX_ATTEMPTS = 6;

export async function processWebhookEvent(eventId: string) {
  const event = await prisma.webhookEvent.findUnique({
    where: {
      id: eventId,
    },
  });

  if (
    !event ||
    event.status !== "PENDING" ||
    event.nextAttemptAt > new Date()
  ) {
    return { outcome: "skipped" as const };
  }

  let failureReason = "VERIFICATION_UNAVAILABLE";

  try {
    const payment = await prisma.payment.findUnique({
      where: {
        reference: event.reference,
      },

      select: {
        provider: true,
        amountMinor: true,
        currency: true,
      },
    });

    if (
      !payment ||
      payment.provider !== "PAYSTACK" ||
      event.provider !== "PAYSTACK" ||
      event.eventType !== "charge.success"
    ) {
      failureReason = "PAYMENT_REFERENCE_UNAVAILABLE";

      throw new Error(failureReason);
    }

    if (
      payment.amountMinor !== event.amountMinor ||
      payment.currency !== event.currency
    ) {
      failureReason = "WEBHOOK_AMOUNT_OR_CURRENCY_MISMATCH";

      throw new Error(failureReason);
    }

    const verified = await paystackGateway.verify(
      event.reference,
    );

    if (
      verified.reference !== event.reference ||
      verified.amountMinor !== event.amountMinor ||
      verified.currency !== event.currency ||
      verified.environment !== "test" ||
      verified.status !== "success"
    ) {
      failureReason = "PROVIDER_VERIFICATION_MISMATCH";

      throw new Error(failureReason);
    }

    failureReason = "RECONCILIATION_FAILED";

    const result =
      await reconcilePaystackPayment(verified);

    failureReason = "EVENT_COMPLETION_FAILED";

    await prisma.webhookEvent.updateMany({
      where: {
        id: event.id,

        status: {
          not: "PROCESSED",
        },
      },

      data: {
        status: "PROCESSED",
        processedAt: new Date(),
        lastError: null,

        attempts: {
          increment: 1,
        },
      },
    });

    return {
      outcome: "processed" as const,
      alreadyProcessed: result.alreadyProcessed,
    };
  } catch {
    const nextAttempt = event.attempts + 1;

    const exhausted = nextAttempt >= MAX_ATTEMPTS;

    const delayMinutes = Math.min(
      60,
      2 ** (nextAttempt - 1),
    );

    await prisma.webhookEvent.updateMany({
      where: {
        id: event.id,
        status: "PENDING",
        attempts: event.attempts,
      },

      data: {
        status: exhausted ? "REVIEW" : "PENDING",

        attempts: {
          increment: 1,
        },

        lastError: failureReason,

        nextAttemptAt: new Date(
          Date.now() + delayMinutes * 60 * 1000,
        ),
      },
    });

    return {
      outcome: exhausted
        ? ("review" as const)
        : ("retry" as const),
    };
  }
}