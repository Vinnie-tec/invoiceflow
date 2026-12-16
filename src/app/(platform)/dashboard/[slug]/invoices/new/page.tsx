import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Users } from "lucide-react";

import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";

import { requireWorkspace } from "@/features/organizations/queries";
import { CURRENCIES } from "@/features/organizations/types";

import { getInvoiceClients } from "@/features/invoices/queries";
import { InvoiceForm } from "@/features/invoices/components/invoice-form";

export const metadata: Metadata = {
  title: "Create invoice",
};

function getDefaultDueDate(): string {
  return new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
}

async function NewInvoiceContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const workspace = await requireWorkspace(
    slug,
    "invoices:create",
  );

  const clients = await getInvoiceClients(slug);

  const currency =
    CURRENCIES.find(
      (code) =>
        code === workspace.organization.defaultCurrency,
    ) ?? "NGN";

  const dueDate = getDefaultDueDate();

  return (
    <div className="invoice-editor">
      <Link
        href={`/dashboard/${slug}/invoices`}
        className="back-link"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        Back to invoices
      </Link>

      <PageHeader
        eyebrow="Invoice management"
        title="Create an invoice."
        description="Professional billing, beautifully simplified."
      />

      {clients.length === 0 ? (
        <EmptyState
          icon={<Users size={32} />}
          title="Add a client first."
          description="You need an active client before creating an invoice."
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
          slug={slug}
          clients={clients}
          initialValues={{
            clientId: "",
            currency,
            dueDate,
            discount: "0",
            taxRate: "0",
            notes: "",
            items: [
              {
                description: "",
                quantity: "1",
                unitPrice: "0",
              },
            ],
          }}
        />
      )}
    </div>
  );
}

export default function NewInvoicePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="page-loading" role="status">
          Preparing the invoice form...
        </div>
      }
    >
      <NewInvoiceContent params={params} />
    </Suspense>
  );
}