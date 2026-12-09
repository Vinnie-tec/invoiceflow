import type { Metadata } from "next";

import { AlertCircle } from "lucide-react";

import { isValidPaymentReference } from "@/features/payments/tokens";

import { VerifyPaymentButton } from "@/features/payments/components/verify-payment-button";

export const metadata: Metadata = {
  title: "Payment confirmation",
};

export default async function PaymentReturnPage({
  searchParams,
}: {
  searchParams: Promise<{
    reference?: string | string[];
    trxref?: string | string[];
  }>;
}) {
  const query = await searchParams;

  const reference = query.reference ?? query.trxref;

  if (!isValidPaymentReference(reference)) {
    return (
      <section className="payment-return">
        <AlertCircle size={36} aria-hidden="true" />

        <h1>Payment reference unavailable.</h1>

        <p>
          We could not identify your transaction.
          Contact the business before attempting
          another payment.
        </p>
      </section>
    );
  }

  return (
    <section className="payment-return">
      <VerifyPaymentButton reference={reference} />
    </section>
  );
}