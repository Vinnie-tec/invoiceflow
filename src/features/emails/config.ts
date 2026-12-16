import "server-only";

import { createHmac } from "node:crypto";
import { z } from "zod";

export function getEmailConfig() {
  if (process.env.EMAIL_ENABLED !== "true") {
    return null;
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  const linkSecret = process.env.EMAIL_LINK_SECRET;

  const recipient = z.email().safeParse(
    process.env.EMAIL_TEST_TO?.trim().toLowerCase(),
  );

  if (
    !apiKey ||
    !from ||
    !linkSecret ||
    !/^[a-f0-9]{64}$/.test(linkSecret) ||
    !recipient.success
  ) {
    throw new Error("Email configuration is incomplete.");
  }

  return {
    apiKey,
    from,
    testRecipient: recipient.data,
    linkSecret,
  };
}

export function deriveEmailPaymentToken(
  deliveryId: string,
  secret: string,
) {
  return createHmac("sha256", secret)
    .update(`invoiceflow:email-payment:v1:${deliveryId}`)
    .digest("hex");
}