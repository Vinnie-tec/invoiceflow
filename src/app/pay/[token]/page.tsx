import { Suspense } from "react";
import { CheckCircle2, ShieldCheck } from "lucide-react";

import { getPublicInvoice } from "@/features/payments/queries";
import { formatMoney } from "@/features/invoices/money";
import { CheckoutForm } from "@/features/payments/components/checkout-form";
import { io } from "next/cache";

async function PublicPaymentContent({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;await io();

  await io();

  const invoice = await getPublicInvoice(token);

  const money = (amount: bigint) => formatMoney(amount, invoice.currency);

  const isPaid = invoice.status === "PAID";

  return (
    <div className="public-payment">
      <section className="public-payment__intro">
        <span className="public-payment__eyebrow">Payment request</span>

        <h1 className="public-payment__title">
          {isPaid ? "You're all paid up." : "Complete your payment."}
        </h1>

        <p className="public-payment__description">
          Invoice {invoice.number} · {invoice.sellerName}
        </p>
      </section>

      <article className="payment-card">
        <div className="payment-card__balance">
          <span className="payment-card__label">Outstanding balance</span>

          <strong className="payment-card__amount">
            {money(invoice.balanceMinor)}
          </strong>

          <span className="payment-card__currency">{invoice.currency}</span>
        </div>

        <dl className="payment-card__summary">
          <div className="payment-card__row">
            <dt>Invoice total</dt>
            <dd>{money(invoice.totalMinor)}</dd>
          </div>

          <div className="payment-card__row">
            <dt>Previously paid</dt>
            <dd>{money(invoice.paidMinor)}</dd>
          </div>

          <div className="payment-card__row">
            <dt>Payment due</dt>

            <dd>
              {new Intl.DateTimeFormat("en-GB", {
                dateStyle: "medium",
                timeZone: "UTC",
              }).format(invoice.dueDate)}
            </dd>
          </div>
        </dl>

        {isPaid ? (
          <div className="payment-card__success">
            <CheckCircle2 size={32} aria-hidden="true" />

            <h2>Payment complete</h2>

            <p>
              This invoice has been fully settled. Thank you for your payment.
            </p>
          </div>
        ) : invoice.canPay ? (
          <CheckoutForm
            token={token}
            currency={invoice.currency}
            balanceMinor={invoice.balanceMinor.toString()}
          />
        ) : (
          <div className="payment-card__unavailable">
            <h2>Online payment unavailable</h2>

            <p>
              Please contact the business that issued this invoice for payment
              assistance.
            </p>
          </div>
        )}

        <div className="payment-card__security">
          <ShieldCheck size={17} aria-hidden="true" />

          <span>Payments securely processed by Paystack.</span>
        </div>

        <p className="payment-card__environment">
          Test mode — no real money will be collected.
        </p>
      </article>
    </div>
  );
}

export default function PublicPaymentPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="public-payment" aria-busy="true">
          <section className="public-payment__intro">
            <span className="public-payment__eyebrow">Payment request</span>
            <h1 className="public-payment__title">Loading payment details...</h1>
          </section>
        </div>
      }
    >
      <PublicPaymentContent params={params} />
    </Suspense>
  );
}