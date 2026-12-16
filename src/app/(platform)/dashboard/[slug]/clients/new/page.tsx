import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";

import { ArrowLeft } from "lucide-react";

import { PageHeader } from "@/components/ui/page-header";
import { requireWorkspace } from "@/features/organizations/queries";

import { ClientForm } from "@/features/clients/components/client-form";

export const metadata: Metadata = {
  title: "New client",
};

type NewClientPageProps = {
  params: Promise<{
    slug: string;
  }>;
};

async function NewClientContent({
  params,
}: NewClientPageProps) {
  const { slug } = await params;

  await requireWorkspace(slug, "clients:manage");

  return (
    <div className="client-editor client-editor--new">
      <Link
        href={`/dashboard/${slug}/clients`}
        className="back-link"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        Back to clients
      </Link>

      <PageHeader
        eyebrow="Client management"
        title="Add a new client."
        description="Create a client profile for your invoices and business records."
      />

      <ClientForm slug={slug} />
    </div>
  );
}

export default function NewClientPage(props: NewClientPageProps) {
  return (
    <Suspense
      fallback={
        <div className="page-loading" role="status">
          Preparing the client form...
        </div>
      }
    >
      <NewClientContent {...props} />
    </Suspense>
  );
}