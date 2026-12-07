import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";

import {
  Layers3,
  Building2,
  Plus,
  ShieldCheck,
  Wallet,
  CheckCircle2,
  ArrowUpRight,
} from "lucide-react";

import {
  getMyMemberships,
  requireWorkspace,
} from "@/features/organizations/queries";

import { SignOutButton } from "@/components/auth/sign-out-button";

export const metadata: Metadata = {
  title: "Workspace overview",
};

type WorkspacePageProps = {
  params: Promise<{
    slug: string;
  }>;
};

async function WorkspaceContent({
  params,
}: WorkspacePageProps) {
  const { slug } = await params;

  const workspace = await requireWorkspace(slug);

  const memberships = await getMyMemberships();

  const { organization, role } = workspace;

  return (
    <main className="workspace">
      <header className="workspace-header">
        <Link href="/dashboard" className="brand">
          <Layers3 size={26} aria-hidden="true" />

          <span className="brand__name">
            InvoiceFlow.
          </span>
        </Link>

        <div className="workspace-header__actions">
          <Link
            href="/onboarding"
            className="button button--secondary"
          >
            <Plus size={18} aria-hidden="true" />

            New workspace
          </Link>

          <SignOutButton />
        </div>
      </header>

      <section className="workspace__welcome">
        <span className="workspace__eyebrow">
          Workspace overview
        </span>

        <h1 className="workspace__title">
          {organization.name}
        </h1>

        <p className="workspace__description">
          Your business finances, organized in one place.
        </p>
      </section>

      <section
        className="workspace-summary"
        aria-label="Workspace information"
      >
        <article className="workspace-card">
          <div className="workspace-card__icon">
            <Building2 size={22} aria-hidden="true" />
          </div>

          <p className="workspace-card__label">
            Organization
          </p>

          <h2 className="workspace-card__value">
            {organization.name}
          </h2>
        </article>

        <article className="workspace-card">
          <div className="workspace-card__icon">
            <Wallet size={22} aria-hidden="true" />
          </div>

          <p className="workspace-card__label">
            Default currency
          </p>

          <h2 className="workspace-card__value">
            {organization.defaultCurrency}
          </h2>
        </article>

        <article className="workspace-card">
          <div className="workspace-card__icon">
            <ShieldCheck size={22} aria-hidden="true" />
          </div>

          <p className="workspace-card__label">
            Your access level
          </p>

          <h2 className="workspace-card__value">
            {role.charAt(0) + role.slice(1).toLowerCase()}
          </h2>
        </article>
      </section>

      <section className="workspace-list">
        <div className="workspace-list__header">
          <div>
            <h2 className="workspace-list__title">
              Your workspaces
            </h2>

            <p className="workspace-list__description">
              Manage and switch between your businesses.
            </p>
          </div>
        </div>

        <div className="workspace-list__items">
          {memberships.map((membership) => {
            const item = membership.organization;

            const isActive =
              item.id === organization.id;

            return (
              <Link
                key={item.id}
                href={`/dashboard/${item.slug}`}
                aria-current={
                  isActive ? "page" : undefined
                }
                className={`workspace-item${
                  isActive
                    ? " workspace-item--active"
                    : ""
                }`}
              >
                <div className="workspace-item__avatar">
                  {item.name.charAt(0).toUpperCase()}
                </div>

                <div className="workspace-item__details">
                  <h3 className="workspace-item__name">
                    {item.name}
                  </h3>

                  <p className="workspace-item__meta">
                    {membership.role.toLowerCase()} ·{" "}
                    {item.defaultCurrency}
                  </p>
                </div>

                {isActive ? (
                  <CheckCircle2
                    size={20}
                    className="workspace-item__status"
                    aria-label="Active workspace"
                  />
                ) : (
                  <ArrowUpRight
                    size={20}
                    className="workspace-item__arrow"
                    aria-hidden="true"
                  />
                )}
              </Link>
            );
          })}
        </div>
      </section>
    </main>
  );
}

export default function WorkspacePage(
  props: WorkspacePageProps,
) {
  return (
    <Suspense
      fallback={
        <main className="page-loading" role="status">
          Loading your organization...
        </main>
      }
    >
      <WorkspaceContent params={props.params} />
    </Suspense>
  );
}