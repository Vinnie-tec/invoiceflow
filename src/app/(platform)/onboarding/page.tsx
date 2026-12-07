import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";

import {
  Layers3,
  ShieldCheck,
  Check,
  ArrowLeft,
} from "lucide-react";

import { requireUser } from "@/lib/auth/current-user";

import { OrganizationForm } from "@/features/organizations/components/organization-form";

import { SignOutButton } from "@/components/auth/sign-out-button";

export const metadata: Metadata = {
  title: "Create your workspace",
  description:
    "Set up your business workspace on InvoiceFlow.",
};

async function OnboardingContent() {
  const user = await requireUser();

  return (
    <main className="onboarding">
      <header className="onboarding__header">
        <Link href="/" className="brand">
          <Layers3 size={26} aria-hidden="true" />

          <span className="brand__name">
            InvoiceFlow.
          </span>
        </Link>

        <SignOutButton />
      </header>

      <section className="onboarding__main">
        <div className="onboarding__container">
          <div
            className="onboarding-progress"
            aria-label="Setup progress: step 2 of 2"
          >
            <div className="onboarding-progress__step onboarding-progress__step--completed">
              <span className="onboarding-progress__number">
                <Check size={14} aria-hidden="true" />
              </span>

              <span>Account</span>
            </div>

            <span
              className="onboarding-progress__line"
              aria-hidden="true"
            />

            <div
              className="onboarding-progress__step onboarding-progress__step--active"
              aria-current="step"
            >
              <span className="onboarding-progress__number">
                02
              </span>

              <span>Workspace</span>
            </div>
          </div>

          <div className="onboarding__intro">
            <span className="onboarding__eyebrow">
              Your business. Your space.
            </span>

            <h1 className="onboarding__title">
              Make it yours.
            </h1>

            <p className="onboarding__description">
              {user.firstName
                ? `${user.firstName}, create`
                : "Create"}{" "}
              your workspace and take control of your
              business finances.
            </p>
          </div>

          <div className="onboarding__card">
            <OrganizationForm />
          </div>

          <Link
            href="/dashboard"
            className="onboarding__back"
          >
            <ArrowLeft size={16} aria-hidden="true" />

            Back to dashboard
          </Link>

          <div className="onboarding__trust">
            <ShieldCheck size={16} aria-hidden="true" />

            <span>
              Your workspace is private by default.
            </span>
          </div>
        </div>
      </section>

      <footer className="onboarding__footer">
        <span>InvoiceFlow.</span>

        <span>Clarity in every transaction.</span>
      </footer>
    </main>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <main className="page-loading" role="status">
          Preparing your workspace...
        </main>
      }
    >
      <OnboardingContent />
    </Suspense>
  );
}