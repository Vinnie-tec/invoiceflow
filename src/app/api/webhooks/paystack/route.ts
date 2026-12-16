import { prisma } from "@/lib/prisma";

import {
  verifyPaystackSignature,
} from "@/features/payments/webhooks/signature";

import {
  webhookEnvelopeSchema,
  chargeSuccessSchema,
} from "@/features/payments/webhooks/schemas";

import {
  isValidPaymentReference,
} from "@/features/payments/tokens";

// export const runtime = "nodejs";

const MAX_BODY_BYTES = 256 * 1024;

export async function POST(request: Request) {
  const secret = process.env.PAYSTACK_WEBHOOK_SECRET;

  if (!secret?.startsWith("whsec_")) {
    console.error("Paystack signing secret unavailable.");

    return new Response(null, { status: 503 });
  }

  const contentLength = request.headers.get("content-length");

  if (
    contentLength &&
    Number(contentLength) > MAX_BODY_BYTES
  ) {
    return new Response(null, { status: 413 });
  }

  let rawBody: Buffer;

  try {
    rawBody = Buffer.from(await request.arrayBuffer());
  } catch {
    return new Response(null, { status: 400 });
  }

  if (rawBody.length > MAX_BODY_BYTES) {
    return new Response(null, { status: 413 });
  }

  const signature = request.headers.get(
    "paystack-signature",
  );

  const authenticated = verifyPaystackSignature(
    rawBody,
    signature,
    [secret],
  );

  if (!authenticated) {
    return new Response(null, { status: 401 });
  }

  let payload: unknown;

  try {
    payload = JSON.parse(rawBody.toString("utf8"));
  } catch {
    return new Response(null, { status: 400 });
  }

  const envelope =
    webhookEnvelopeSchema.safeParse(payload);

  if (!envelope.success) {
    return new Response(null, { status: 400 });
  }

  if (envelope.data.event !== "charge.success") {
    return new Response(null, { status: 200 });
  }

  const parsed = chargeSuccessSchema.safeParse(payload);

  if (!parsed.success) {
    return new Response(null, { status: 400 });
  }

  const { data } = parsed.data;

  // Ignore live transactions in our test environment.
  if (data.domain !== "test") {
    return new Response(null, { status: 200 });
  }

  // Ignore payments unrelated to InvoiceFlow.
  if (!isValidPaymentReference(data.reference)) {
    return new Response(null, { status: 200 });
  }

  const eventKey =
    `paystack:charge.success:${data.reference}`;

  try {
    const stored = await prisma.webhookEvent.upsert({
      where: { eventKey },

      create: {
        provider: "PAYSTACK",
        eventType: "charge.success",
        eventKey,
        reference: data.reference,
        amountMinor: BigInt(data.amount),
        currency: data.currency,
      },

      update: {
        deliveryCount: {
          increment: 1,
        },
      },

      select: {
        amountMinor: true,
        currency: true,
      },
    });

    if (
      stored.amountMinor !== BigInt(data.amount) ||
      stored.currency !== data.currency
    ) {
      console.error(
        "Conflicting Paystack webhook delivery.",
        eventKey,
      );

      return new Response(null, { status: 409 });
    }

    return new Response(null, { status: 200 });
  } catch {
    console.error("Unable to persist Paystack webhook.");

    return new Response(null, { status: 503 });
  }
}