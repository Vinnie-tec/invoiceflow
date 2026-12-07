import Link from "next/link";

import {
  Layers3,
  ArrowUpRight,
  ShieldCheck,
} from "lucide-react";

import type { ReactNode } from "react";

export default function AuthLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <main className="auth-layout">
      <section className="auth-layout__main">
        <header className="auth-layout__header">
          <Link href="/" className="brand">
            <Layers3 size={26} aria-hidden="true" />
            <span className="brand__name">
              InvoiceFlow.
            </span>
          </Link>
        </header>

        <div className="auth-layout__content">
          {children}
        </div>

        <footer className="auth-layout__footer">
          <ShieldCheck size={16} aria-hidden="true" />
          <span>
            Your financial information deserves protection.
          </span>
        </footer>
      </section>

      <aside className="auth-layout__showcase">
        <div className="auth-showcase">
          <div className="auth-showcase__eyebrow">
            <span>The intelligent way to get paid</span>
            <ArrowUpRight size={18} aria-hidden="true" />
          </div>

          <div className="auth-showcase__content">
            <h2 className="auth-showcase__title">
              Less chasing.
              <span>More creating.</span>
            </h2>

            <p className="auth-showcase__description">
              Manage invoices, reconcile payments and
              take control of your business finances.
            </p>
          </div>

          <div
            className="auth-showcase__visual"
            aria-hidden="true"
          >
            <div className="auth-preview">
              <span className="auth-preview__label">
                Revenue overview
              </span>

              <strong className="auth-preview__amount">
                ₦2,450,000
              </strong>

              <span className="auth-preview__caption">
                Illustrative dashboard preview
              </span>

              <div className="auth-preview__chart">
                {[28, 44, 36, 62, 48, 74, 65, 90].map(
                  (height, index) => (
                    <span
                      key={index}
                      className="auth-preview__bar"
                      style={{ height: `${height}%` }}
                    />
                  ),
                )}
              </div>
            </div>
          </div>

          <p className="auth-showcase__footer">
            Designed for ambitious businesses.
          </p>
        </div>
      </aside>
    </main>
  );
}