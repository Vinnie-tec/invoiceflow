import "server-only";

import { z } from "zod";

import type { PaymentGateway } from "./types";

const PAYSTACK_API_URL = "https://api.paystack.co";

export const PAYSTACK_MIN_NGN_MINOR = BigInt(5000);

const initializeResponseSchema = z.object({
  status: z.literal(true),

  data: z.object({
    authorization_url: z.url(),
    reference: z.string(),
  }),
});

const verifyResponseSchema = z.object({
  status: z.literal(true),

  data: z.object({
    reference: z.string(),
    amount: z.int().positive(),
    currency: z.string().length(3),
    status: z.string(),
    domain: z.enum(["test", "live"]),
  }),
});

function getSecretKey() {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;

  if (!secretKey?.startsWith("sk_test_")) {
    throw new Error(
      "A Paystack test secret key is required.",
    );
  }

  return secretKey;
}

async function paystackRequest(
  path: string,
  options: RequestInit = {},
): Promise<unknown> {
  const response = await fetch(
    `${PAYSTACK_API_URL}${path}`,
    {
      ...options,

      headers: {
        Authorization: `Bearer ${getSecretKey()}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },

      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    },
  );

  if (!response.ok) {
    throw new Error(
      `Paystack request failed (${response.status}).`,
    );
  }

  const body: unknown = await response.json();

  return body;
}

export const paystackGateway: PaymentGateway = {
  async initialize(input) {
    const amount = Number(input.amountMinor);

    if (
      !Number.isSafeInteger(amount) ||
      input.amountMinor < PAYSTACK_MIN_NGN_MINOR ||
      input.currency !== "NGN"
    ) {
      throw new Error("Unsupported payment amount or currency.");
    }

    if (!/^ACCT_[a-zA-Z0-9]+$/.test(input.settlementAccount)) {
      throw new Error("Invalid settlement account.");
    }

    const response = await paystackRequest(
      "/transaction/initialize",
      {
        method: "POST",

        body: JSON.stringify({
          email: input.email,
          amount: input.amountMinor.toString(),
          currency: input.currency,
          reference: input.reference,
          callback_url: input.callbackUrl,

          subaccount: input.settlementAccount,
          transaction_charge: 0,
          bearer: "subaccount",

          channels: ["card"],
        }),
      },
    );

    const parsed = initializeResponseSchema.parse(response);

    const checkoutUrl = new URL(
      parsed.data.authorization_url,
    );

    if (
      checkoutUrl.origin !== "https://checkout.paystack.com" ||
      parsed.data.reference !== input.reference
    ) {
      throw new Error("Invalid checkout response.");
    }

    return {
      reference: parsed.data.reference,
      checkoutUrl: checkoutUrl.toString(),
    };
  },

  async verify(reference) {
    const response = await paystackRequest(
      `/transaction/verify/${encodeURIComponent(reference)}`,
    );

    const parsed = verifyResponseSchema.parse(response);

    return {
      reference: parsed.data.reference,
      amountMinor: BigInt(parsed.data.amount),
      currency: parsed.data.currency,
      status: parsed.data.status,
      environment: parsed.data.domain,
    };
  },
};