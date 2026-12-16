import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { ArrowLeft } from "lucide-react";

import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";

import { requireWorkspace } from "@/features/organizations/queries";
import { CURRENCIES } from "@/features/organizations/types";

import {
  getInvoice,
  getInvoiceClients,
} from "@/features/invoices/queries";

import { minorToMajor } from "@/features/invoices/money";

import { InvoiceForm } from "@/features/invoices/components/invoice-form";

export const metadata: Metadata = {
  title: "Edit invoice",
};

type EditInvoicePageProps = {
  params: Promise<{
    slug: string;
    invoiceId: string;
  }>;
};

async function EditInvoiceContent({
  params,
}: EditInvoicePageProps) {
  const { slug, invoiceId } = await params;

  await requireWorkspace(slug, "invoices:update");

  const { invoice } = await getInvoice(slug, invoiceId);

  const detailPath =
    `/dashboard/${slug}/invoices/${invoiceId}`;

  if (invoice.status !== "DRAFT") {
    redirect(detailPath);
  }

  const clients = await getInvoiceClients(slug);

  const clientAvailable = clients.some(
    (client) => client.id === invoice.clientId,
  );

  const currency = CURRENCIES.find(
    (code) => code === invoice.currency,
  );

  if (!currency) {
    throw new Error("Unsupported invoice currency.");
  }

  return (
    <div className="invoice-editor">
      <Link href={detailPath} className="back-link">
        <ArrowLeft size={16} aria-hidden="true" />
        Back to invoice
      </Link>

      <PageHeader
        eyebrow="Draft invoice"
        title="Edit invoice."
        description="Review and update your invoice before issuing it."
      />

      {!clientAvailable && (
        <p className="client-notice" role="status">
          The original client is archived.
          Restore them or select another active client.
        </p>
      )}

      {clients.length === 0 ? (
        <EmptyState
          title="No active clients."
          description="Restore or create a client before updating this invoice."
          action={
            <Link
              href={`/dashboard/${slug}/clients`}
              className="button button--primary"
            >
              Manage clients
            </Link>
          }
        />
      ) : (
        <InvoiceForm
          key={`${invoice.id}:${invoice.version}`}
          slug={slug}
          clients={clients}
          target={{
            id: invoice.id,
            version: invoice.version,
          }}
          initialValues={{
            clientId: clientAvailable ? invoice.clientId : "",
            currency,
            dueDate: invoice.dueDate.toISOString().slice(0, 10),
            discount: minorToMajor(invoice.discountMinor),
            taxRate: minorToMajor(BigInt(invoice.taxRateBps)),
            notes: invoice.notes ?? "",

            items: invoice.items.map((item) => ({
              description: item.description,
              quantity: String(item.quantity),
              unitPrice: minorToMajor(item.unitPriceMinor),
            })),
          }}
        />
      )}
    </div>
  );
}

export default function EditInvoicePage(props: EditInvoicePageProps) {
  return (
    <Suspense
      fallback={
        <div className="page-loading" role="status">
          Preparing the invoice editor...
        </div>
      }
    >
      <EditInvoiceContent {...props} />
    </Suspense>
  );
}