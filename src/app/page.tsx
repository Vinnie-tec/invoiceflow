import Link from "next/link";
import {
  ArrowUpRight,
  ArrowRight,
  Layers3,
} from "lucide-react";

export default function HomePage() {
  return (
    <main className="landing">
      <header className="landing-header">
        <Link href="/" className="brand">
          <Layers3 size={26} aria-hidden="true" />
          <span className="brand__name">
            InvoiceFlow.
          </span>
        </Link>

        <nav
          className="landing-header__nav"
          aria-label="Main navigation"
        >
          <Link
            href="/sign-in"
            className="button button--ghost"
          >
            Sign in
          </Link>

          <Link
            href="/sign-up"
            className="button button--primary"
          >
            Get started
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </nav>
      </header>

      <section className="landing-hero">
        <span className="landing-hero__eyebrow">
          Financial clarity for modern businesses
        </span>

        <h1 className="landing-hero__title">
          Get paid.
          <span>Stay in control.</span>
        </h1>

        <p className="landing-hero__description">
          Create professional invoices, reconcile payments
          and manage your business finances from one
          intelligent workspace.
        </p>

        <div className="landing-hero__actions">
          <Link
            href="/sign-up"
            className="button button--primary"
          >
            Create your account
            <ArrowRight size={18} aria-hidden="true" />
          </Link>

          <Link
            href="/dashboard"
            className="button button--secondary"
          >
            Go to dashboard
          </Link>
        </div>
      </section>
    </main>
  );
}