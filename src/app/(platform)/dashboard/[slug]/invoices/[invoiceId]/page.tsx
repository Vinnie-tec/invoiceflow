import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";

import { PaymentLinkButton } from "@/features/payments/components/payment-link-button";

import { ArrowLeft, Pencil, LockKeyhole, Download } from "lucide-react";

import { PageHeader } from "@/components/ui/page-header";

import { hasPermission } from "@/lib/auth/permissions";
import { getInvoice } from "@/features/invoices/queries";

import { formatMoney, minorToMajor } from "@/features/invoices/money";

import { IssueInvoiceButton } from "@/features/invoices/components/issue-invoice-button";

import { InvoiceEmailControls } from "@/features/emails/components/invoice-email-controls";
import { voidInvoice } from "@/features/invoices/void-invoice";

import { AdminForm } from "@/features/administration/components/admin-form";

export const metadata: Metadata = {
  title: "Invoice details",
};

type InvoiceDetailsPageProps = {
  params: Promise<{
    slug: string;
    invoiceId: string;
  }>;
};

async function InvoiceDetailsContent({
  params,
}: InvoiceDetailsPageProps) {
  const { slug, invoiceId } = await params;

  const { invoice, workspace } = await getInvoice(slug, invoiceId);

  const isDraft = invoice.status === "DRAFT";

  const canEdit = isDraft && hasPermission(workspace.role, "invoices:update");

  const canIssue = isDraft && hasPermission(workspace.role, "invoices:send");

  const canEmail =
    (invoice.status === "ISSUED" || invoice.status === "PARTIALLY_PAID") &&
    hasPermission(workspace.role, "invoices:send");

  const canSharePayment =
    (invoice.status === "ISSUED" || invoice.status === "PARTIALLY_PAID") &&
    hasPermission(workspace.role, "invoices:send");

  const basePath = `/dashboard/${slug}/invoices`;

  const balanceMinor = invoice.totalMinor - invoice.paidMinor;

  const money = (value: bigint) => formatMoney(value, invoice.currency);

  const formatDate = (date: Date) =>
    new Intl.DateTimeFormat("en-GB", {
      dateStyle: "long",
      timeZone: "UTC",
    }).format(date);

  const status = invoice.status.toLowerCase().replaceAll("_", "-");
  const canVoid =
    invoice.status === "ISSUED" &&
    invoice.paidMinor === BigInt(0) &&
    hasPermission(workspace.role, "invoices:void");

  const overdue =
    (invoice.status === "ISSUED" || invoice.status === "PARTIALLY_PAID") &&
    balanceMinor > BigInt(0) &&
    invoice.dueDate.toISOString().slice(0, 10) <
      new Date().toISOString().slice(0, 10);

  return (
    <div className="invoice-details">
      <Link href={basePath} className="back-link">
        <ArrowLeft size={16} aria-hidden="true" />
        Back to invoices
      </Link>

      <PageHeader
        eyebrow="Invoice details"
        title={invoice.number ?? "Draft invoice"}
        description="Review billing details and invoice activity."
        actions={
          canEdit ? (
            <Link
              href={`${basePath}/${invoice.id}/edit`}
              className="button button--secondary"
            >
              <Pencil size={18} aria-hidden="true" />
              Edit draft
            </Link>
          ) : undefined
        }
      />
      {!isDraft && invoice.status !== "VOID" && invoice.number && (
        <div className="invoice-download">
          <a
            href={`${basePath}/${invoice.id}/pdf`}
            className="button button--secondary invoice-download__button"
            download
          >
            <Download size={18} aria-hidden="true" />
            Download PDF
          </a>
        </div>
      )}

      <div className="invoice-details__status">
        <span className={`status-badge status-badge--${status}`}>
          {invoice.status.replaceAll("_", " ")}
        </span>

        {overdue && (
          <span className="status-badge status-badge--overdue">Overdue</span>
        )}

        {!isDraft && (
          <span className="invoice-details__locked">
            <LockKeyhole size={15} aria-hidden="true" />
            Billing details locked
          </span>
        )}
      </div>

      {invoice.status === "VOID" && (
        <section className="invoice-void-notice" role="status">
          <h2>Invoice voided</h2>

          <p>This invoice has been cancelled and is no longer payable.</p>

          {invoice.voidReason && <p>Reason: {invoice.voidReason}</p>}

          {invoice.voidedAt && (
            <time dateTime={invoice.voidedAt.toISOString()}>
              {formatDate(invoice.voidedAt)}
            </time>
          )}
        </section>
      )}

      {canVoid && (
        <section className="invoice-danger-zone">
          <header className="invoice-danger-zone__header">
            <h2>Void invoice</h2>

            <p>
              Permanently cancel this invoice without deleting its original
              billing or audit records.
            </p>
          </header>

          <AdminForm
            key={`${invoice.id}:${invoice.version}`}
            action={voidInvoice.bind(null, slug, {
              id: invoice.id,
              version: invoice.version,
            })}
            submitLabel="Void invoice permanently"
            variant="danger"
          >
            <div className="form-field">
              <label htmlFor="void-reason" className="form-field__label">
                Reason for cancellation
              </label>

              <textarea
                id="void-reason"
                name="reason"
                className="form-field__textarea"
                rows={3}
                minLength={5}
                maxLength={500}
                required
              />
            </div>
          </AdminForm>
        </section>
      )}

      <article className="invoice-document">
        <header className="invoice-document__header">
          <div className="invoice-document__seller">
            <h2 className="invoice-document__brand">{invoice.sellerName}</h2>

            <p>Professional invoice</p>
          </div>

          <div className="invoice-document__identity">
            <span className="invoice-document__heading">INVOICE</span>

            <strong>{invoice.number ?? "DRAFT"}</strong>
          </div>
        </header>

        <section className="invoice-document__information">
          <div className="invoice-document__recipient">
            <span className="invoice-document__label">Bill to</span>

            <h3>{invoice.clientCompanyName ?? invoice.clientName}</h3>

            {invoice.clientCompanyName && <p>{invoice.clientName}</p>}

            <p>{invoice.clientEmail}</p>

            {invoice.clientBillingAddress && (
              <p>{invoice.clientBillingAddress}</p>
            )}

            {invoice.clientTaxId && <p>Tax ID: {invoice.clientTaxId}</p>}
          </div>

          <dl className="invoice-document__metadata">
            <div>
              <dt>Issue date</dt>
              <dd>
                {invoice.issuedAt ? formatDate(invoice.issuedAt) : "Not issued"}
              </dd>
            </div>

            <div>
              <dt>Payment due</dt>
              <dd>{formatDate(invoice.dueDate)}</dd>
            </div>

            <div>
              <dt>Currency</dt>
              <dd>{invoice.currency}</dd>
            </div>
          </dl>
        </section>

        <div className="invoice-document__table-wrapper">
          <table className="invoice-document__table">
            <thead>
              <tr>
                <th scope="col">Description</th>
                <th scope="col">Quantity</th>
                <th scope="col">Unit price</th>
                <th scope="col">Amount</th>
              </tr>
            </thead>

            <tbody>
              {invoice.items.map((item) => (
                <tr key={item.id}>
                  <td>{item.description}</td>
                  <td>{item.quantity}</td>
                  <td>{money(item.unitPriceMinor)}</td>
                  <td>{money(item.amountMinor)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <section className="invoice-document__summary">
          <dl className="invoice-document__totals">
            <div>
              <dt>Subtotal</dt>
              <dd>{money(invoice.subtotalMinor)}</dd>
            </div>

            <div>
              <dt>Discount</dt>
              <dd>−{money(invoice.discountMinor)}</dd>
            </div>

            <div>
              <dt>Tax ({minorToMajor(BigInt(invoice.taxRateBps))}%)</dt>
              <dd>{money(invoice.taxMinor)}</dd>
            </div>

            <div className="invoice-document__total">
              <dt>Total</dt>
              <dd>{money(invoice.totalMinor)}</dd>
            </div>

            <div>
              <dt>Amount paid</dt>
              <dd>{money(invoice.paidMinor)}</dd>
            </div>

            <div className="invoice-document__balance">
              <dt>Balance due</dt>
              <dd>
                {invoice.status === "DRAFT" || invoice.status === "VOID"
                  ? "—"
                  : money(balanceMinor)}
              </dd>
            </div>
          </dl>
        </section>

        {invoice.notes && (
          <section className="invoice-document__notes">
            <h3>Notes and payment terms</h3>
            <p>{invoice.notes}</p>
          </section>
        )}

        <footer className="invoice-document__footer">
          Thank you for your business.
        </footer>
      </article>

      {canIssue && (
        <section className="invoice-details__actions">
          <IssueInvoiceButton
            key={`${invoice.id}:${invoice.version}`}
            slug={slug}
            target={{
              id: invoice.id,
              version: invoice.version,
            }}
          />
        </section>
      )}

      {canSharePayment && (
        <PaymentLinkButton
          slug={slug}
          target={{
            id: invoice.id,
            version: invoice.version,
          }}
          hasExistingLink={Boolean(invoice.paymentTokenHash)}
        />
      )}

      {canEmail && invoice.number && (
        <InvoiceEmailControls
          slug={slug}
          target={{
            id: invoice.id,
            version: invoice.version,
          }}
          recipient={invoice.clientEmail}
          invoiceNumber={invoice.number}
          remindersEnabled={invoice.remindersEnabled}
        />
      )}

      {invoice.emailDeliveries.length > 0 && (
        <section className="email-history">
          <header className="email-history__header">
            <h2 className="email-history__title">Email activity</h2>

            <p className="email-history__description">
              Track invoice emails and automated reminders. Showing up to 20
              recent records.
            </p>
          </header>

          <div className="email-history__list">
            {invoice.emailDeliveries.map((delivery) => (
              <article key={delivery.id} className="email-history__item">
                <div className="email-history__details">
                  <h3 className="email-history__name">
                    {delivery.kind === "INVOICE"
                      ? "Invoice email"
                      : "Payment reminder"}
                  </h3>

                  <p className="email-history__date">
                    {new Intl.DateTimeFormat("en-GB", {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: "UTC",
                    }).format(delivery.acceptedAt ?? delivery.createdAt)}
                    {" UTC"}
                  </p>

                  <span className="email-history__attempts">
                    Attempts: {delivery.attempts}
                  </span>

                  {delivery.status === "REVIEW" && (
                    <p className="email-history__warning">
                      Delivery requires investigation.
                    </p>
                  )}
                </div>

                <span
                  className={`status-badge status-badge--${delivery.status.toLowerCase()}`}
                >
                  {delivery.status === "ACCEPTED"
                    ? "Provider accepted"
                    : delivery.status === "REVIEW"
                      ? "Needs review"
                      : delivery.status}
                </span>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default function InvoiceDetailsPage(props: InvoiceDetailsPageProps) {
  return (
    <Suspense
      fallback={
        <div className="page-loading" role="status">
          Loading invoice details...
        </div>
      }
    >
      <InvoiceDetailsContent {...props} />
    </Suspense>
  );
}
