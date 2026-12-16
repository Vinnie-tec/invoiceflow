import { Suspense } from "react";
import type { Metadata } from "next";
import { AlertCircle } from "lucide-react";

import { isValidPaymentReference } from "@/features/payments/tokens";
import { VerifyPaymentButton } from "@/features/payments/components/verify-payment-button";

export const metadata: Metadata = {
  title: "Payment confirmation",
};

type ReturnSearchParams = Promise<{
  reference?: string | string[];
  trxref?: string | string[];
}>;

async function PaymentReturnContent({
  searchParams,
}: {
  searchParams: ReturnSearchParams;
}) {
  const query = await searchParams;
  const reference = query.reference ?? query.trxref;

  if (!isValidPaymentReference(reference)) {
    return (
      <section className="payment-return">
        <AlertCircle size={36} aria-hidden="true" />

        <h1>Payment reference unavailable.</h1>

        <p>
          We could not identify your transaction. Contact the business before
          attempting another payment.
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

export default function PaymentReturnPage({
  searchParams,
}: {
  searchParams: ReturnSearchParams;
}) {
  return (
    <Suspense
      fallback={
        <section className="payment-return" aria-busy="true">
          <h1>Confirming your payment...</h1>
          <p>Please wait while we prepare your payment verification.</p>
        </section>
      }
    >
      <PaymentReturnContent searchParams={searchParams} />
    </Suspense>
  );
}