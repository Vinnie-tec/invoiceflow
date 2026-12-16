import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";

import { CreditCard, ArrowUpRight, CircleAlert } from "lucide-react";

import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";

import { getWorkspacePayments } from "@/features/payments/queries";
import { hasPermission } from "@/lib/auth/permissions";

import { RefreshPaymentButton } from "@/features/payments/components/refresh-payment-button";
import { formatMoney } from "@/features/invoices/money";

export const metadata: Metadata = {
  title: "Payments",
};

async function PaymentsContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const { payments, workspace } = await getWorkspacePayments(slug);

  const canReconcile = hasPermission(workspace.role, "payments:reconcile");

  const requiresReview = payments.some(
    (payment) => payment.unappliedMinor > BigInt(0),
  );

  return (
    <div className="payments-page">
      <PageHeader
        eyebrow="Payment reconciliation"
        title="Payments."
        description="Monitor transactions and track how payments are allocated to invoices."
      />

      {requiresReview && (
        <div className="payment-notice" role="status">
          <CircleAlert size={20} aria-hidden="true" />

          <p>
            Some recent payments contain excess amounts that require
            reconciliation review.
          </p>
        </div>
      )}

      <section className="payments-directory">
        <header className="payments-directory__header">
          <h2 className="payments-directory__title">Recent transactions</h2>

          <span className="payments-directory__count">
            Latest {payments.length} transactions
          </span>
        </header>

        {payments.length === 0 ? (
          <EmptyState
            icon={<CreditCard size={32} />}
            title="No payments yet."
            description="Share an invoice payment link to start receiving payments."
            action={
              <Link
                href={`/dashboard/${slug}/invoices`}
                className="button button--primary"
              >
                View invoices
              </Link>
            }
          />
        ) : (
          <div className="payment-table-wrapper">
            <table className="payment-table">
              <thead>
                <tr>
                  <th scope="col">Invoice</th>
                  <th scope="col">Provider</th>
                  <th scope="col">Amount</th>
                  <th scope="col">Allocated</th>
                  <th scope="col">Unapplied</th>
                  <th scope="col">Status</th>
                  <th scope="col">Date</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>

              <tbody>
                {payments.map((payment) => {
                  const money = (amount: bigint) =>
                    formatMoney(amount, payment.currency);

                  const statusClass = payment.status
                    .toLowerCase()
                    .replaceAll("_", "-");

                  return (
                    <tr key={payment.id} className="payment-table__row">
                      <td>
                        <div className="payment-table__identity">
                          <strong>{payment.invoice.number ?? "Invoice"}</strong>

                          <span>{payment.invoice.clientName}</span>
                        </div>
                      </td>

                      <td>{payment.provider}</td>

                      <td className="payment-table__amount">
                        {money(payment.amountMinor)}
                      </td>

                      <td>{money(payment.allocatedMinor)}</td>

                      <td
                        className={
                          payment.unappliedMinor > BigInt(0)
                            ? "payment-table__unapplied"
                            : undefined
                        }
                      >
                        {money(payment.unappliedMinor)}
                      </td>

                      <td>
                        <span
                          className={`status-badge status-badge--${statusClass}`}
                        >
                          {payment.status.replaceAll("_", " ")}
                        </span>
                      </td>

                      <td>
                        {new Intl.DateTimeFormat("en-GB", {
                          dateStyle: "medium",
                          timeZone: "UTC",
                        }).format(payment.verifiedAt ?? payment.createdAt)}
                      </td>
                      <td>
                        <div className="payment-table__actions">
                          {canReconcile &&
                            payment.provider === "PAYSTACK" &&
                            payment.status !== "SUCCEEDED" && (
                              <RefreshPaymentButton
                                slug={slug}
                                paymentId={payment.id}
                              />
                            )}

                          <Link
                            href={`/dashboard/${slug}/invoices/${payment.invoice.id}`}
                            className="icon-button"
                            aria-label={`View invoice ${payment.invoice.number ?? ""}`}
                          >
                            <ArrowUpRight size={18} aria-hidden="true" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default function PaymentsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="page-loading" role="status">
          Loading payments...
        </div>
      }
    >
      <PaymentsContent params={params} />
    </Suspense>
  );
}
