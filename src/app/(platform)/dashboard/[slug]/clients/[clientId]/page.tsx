import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";

import {
  ArrowLeft,
  UserRound,
  CalendarDays,
  Building2,
} from "lucide-react";

import { PageHeader } from "@/components/ui/page-header";

import { getClient } from "@/features/clients/queries";
import { hasPermission } from "@/lib/auth/permissions";

import { ClientForm } from "@/features/clients/components/client-form";

import { ClientStatusButton } from "@/features/clients/components/client-status-button";

export const metadata: Metadata = {
  title: "Client details",
};

type ClientPageProps = {
  params: Promise<{
    slug: string;
    clientId: string;
  }>;
};

async function ClientContent({
  params,
}: ClientPageProps) {
  const { slug, clientId } = await params;

  const { client, workspace } = await getClient(
    slug,
    clientId,
  );

  const canManage = hasPermission(
    workspace.role,
    "clients:manage",
  );

  const archived = client.status === "ARCHIVED";

  const details = [
    { label: "Full name", value: client.name },
    { label: "Email address", value: client.email },
    { label: "Company", value: client.companyName },
    { label: "Phone", value: client.phone },
    { label: "Street address", value: client.address },
    { label: "City", value: client.city },
    { label: "State / Region", value: client.state },
    { label: "Country", value: client.country },
    { label: "Postal code", value: client.postalCode },
    { label: "Tax ID", value: client.taxId },
    { label: "Notes", value: client.notes },
  ];

  return (
    <div className="client-editor client-editor--details">
      <Link
        href={`/dashboard/${slug}/clients`}
        className="back-link"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        Back to clients
      </Link>

      <PageHeader
        eyebrow="Client profile"
        title={client.name}
        description={
          client.companyName ?? "Individual client"
        }
      />

      <section className="client-profile">
        <div className="client-profile__avatar">
          <UserRound size={32} aria-hidden="true" />
        </div>

        <div className="client-profile__identity">
          <h2 className="client-profile__name">
            {client.name}
          </h2>

          <p className="client-profile__email">
            {client.email}
          </p>

          <div className="client-profile__metadata">
            {client.companyName && (
              <span>
                <Building2
                  size={16}
                  aria-hidden="true"
                />
                {client.companyName}
              </span>
            )}

            <span>
              <CalendarDays
                size={16}
                aria-hidden="true"
              />

              Added{" "}
              {new Intl.DateTimeFormat("en-GB", {
                dateStyle: "medium",
                timeZone: "UTC",
              }).format(client.createdAt)}
            </span>
          </div>
        </div>

        <span
          className={`status-badge status-badge--${client.status.toLowerCase()}`}
        >
          {archived ? "Archived" : "Active"}
        </span>
      </section>

      {archived && (
        <div className="client-notice" role="status">
          This client is archived. Restore the client
          before making changes.
        </div>
      )}

      {canManage && !archived ? (
        <ClientForm
          key={`${client.id}:${client.version}`}
          slug={slug}
          client={{
            id: client.id,
            version: client.version,
            name: client.name,
            email: client.email,
            companyName: client.companyName,
            phone: client.phone,
            address: client.address,
            city: client.city,
            state: client.state,
            country: client.country,
            postalCode: client.postalCode,
            taxId: client.taxId,
            notes: client.notes,
          }}
        />
      ) : (
        <section className="client-details">
          <h2 className="client-details__title">
            Client information
          </h2>

          <dl className="client-details__grid">
            {details.map((detail) => (
              <div
                key={detail.label}
                className="client-details__item"
              >
                <dt>{detail.label}</dt>
                <dd>{detail.value || "Not provided"}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {canManage && (
        <section className="client-management">
          <div className="client-management__content">
            <h2 className="client-management__title">
              Manage client status
            </h2>

            <p className="client-management__description">
              {archived
                ? "Restore this client to your active directory."
                : "Archive this client without removing historical records."}
            </p>
          </div>

          <ClientStatusButton
            key={`${client.id}:${client.version}`}
            slug={slug}
            clientId={client.id}
            version={client.version}
            archived={archived}
          />
        </section>
      )}
    </div>
  );
}

export default function ClientPage(props: ClientPageProps) {
  return (
    <Suspense
      fallback={
        <div className="page-loading" role="status">
          Loading client details...
        </div>
      }
    >
      <ClientContent {...props} />
    </Suspense>
  );
}