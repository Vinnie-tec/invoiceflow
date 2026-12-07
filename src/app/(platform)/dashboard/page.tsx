import type { Metadata } from "next";
import { Suspense } from "react";

import {
  LayoutDashboard,
  Building2,
  ShieldCheck,
} from "lucide-react";

import { requireUser } from "@/lib/auth/current-user";
import { SignOutButton } from "@/components/auth/sign-out-button";

export const metadata: Metadata = {
  title: "Dashboard",
};

async function DashboardContent() {
  const user = await requireUser();

  return (
    <main className="dashboard">
      <header className="dashboard__header">
        <div className="dashboard__brand">
          <LayoutDashboard size={24} aria-hidden="true" />
          <span>InvoiceFlow.</span>
        </div>

        <SignOutButton />
      </header>

      <section className="dashboard__welcome">
        <span className="dashboard__eyebrow">
          Your financial workspace
        </span>

        <h1 className="dashboard__title">
          Welcome, {user.firstName || "there"}.
        </h1>

        <p className="dashboard__description">
          A clearer picture of your business starts here.
        </p>
      </section>

      <section className="dashboard__getting-started">
        <article className="setup-card">
          <div className="setup-card__icon">
            <ShieldCheck size={24} aria-hidden="true" />
          </div>

          <div className="setup-card__content">
            <h2 className="setup-card__title">
              Account created
            </h2>

            <p className="setup-card__description">
              You are signed in as {user.email}.
            </p>
          </div>

          <span className="setup-card__status">
            Completed
          </span>
        </article>

        <article className="setup-card">
          <div className="setup-card__icon">
            <Building2 size={24} aria-hidden="true" />
          </div>

          <div className="setup-card__content">
            <h2 className="setup-card__title">
              Set up your workspace
            </h2>

            <p className="setup-card__description">
              Create an organization to start managing
              clients, invoices and payments.
            </p>
          </div>

          <span className="setup-card__status">
            Next step
          </span>
        </article>
      </section>
    </main>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <main className="dashboard-loading" role="status">
          Preparing your workspace...
        </main>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}