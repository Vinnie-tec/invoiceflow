import type { Metadata } from "next";

import {
  Building2,
  Wallet,
  ShieldCheck,
  FileText,
  Check,
} from "lucide-react";

import { requireUser } from "@/lib/auth/current-user";

import { requireWorkspace } from "@/features/organizations/queries";

import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = {
  title: "Workspace overview",
};

type WorkspacePageProps = {
  params: Promise<{
    slug: string;
  }>;
};

export default async function WorkspacePage({
  params,
}: WorkspacePageProps) {
  const { slug } = await params;

  const workspace = await requireWorkspace(
    slug,
    "dashboard:view",
  );

  const user = await requireUser();

  const { organization, role } = workspace;

  const summary = [
    {
      label: "Organization",
      value: organization.name,
      icon: Building2,
      description: "Your active business workspace",
    },
    {
      label: "Default currency",
      value: organization.defaultCurrency,
      icon: Wallet,
      description: "Your preferred workspace currency",
    },
    {
      label: "Access level",
      value: role.charAt(0) + role.slice(1).toLowerCase(),
      icon: ShieldCheck,
      description: "Your workspace permissions",
    },
  ];

  return (
    <div className="overview-page">
      <PageHeader
        eyebrow="Your financial workspace"
        title={`Welcome${user.firstName ? `, ${user.firstName}` : ""}.`}
        description="A clearer picture of your business starts here."
      />

      <section
        className="overview-summary"
        aria-label="Workspace summary"
      >
        {summary.map((item) => {
          const Icon = item.icon;

          return (
            <article
              key={item.label}
              className="summary-card"
            >
              <div className="summary-card__header">
                <span className="summary-card__label">
                  {item.label}
                </span>

                <div className="summary-card__icon">
                  <Icon
                    size={21}
                    aria-hidden="true"
                  />
                </div>
              </div>

              <strong className="summary-card__value">
                {item.value}
              </strong>

              <p className="summary-card__description">
                {item.description}
              </p>
            </article>
          );
        })}
      </section>

      <section className="overview-activity">
        <div className="overview-activity__header">
          <h2 className="overview-activity__title">
            Your financial activity
          </h2>

          <span className="overview-activity__status">
            <Check size={15} aria-hidden="true" />
            Workspace ready
          </span>
        </div>

        <EmptyState
          icon={<FileText size={32} />}
          title="A fresh start."
          description="Your workspace is ready. Client management and invoicing will be available as we introduce those features."
        />
      </section>

      <footer className="overview-page__footer">
        <span>InvoiceFlow.</span>

        <span>Your business, beautifully organized.</span>
      </footer>
    </div>
  );
}