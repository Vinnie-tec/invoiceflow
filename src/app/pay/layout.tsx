import type { Metadata } from "next";
import type { ReactNode } from "react";

import Link from "next/link";

import {
  Layers,
  ShieldCheck,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Secure invoice payment",

  robots: {
    index: false,
    follow: false,
  },

  referrer: "no-referrer",
};

export default function PaymentLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <main className="payment-layout">
      <header className="payment-layout__header">
        <Link href="/" className="brand">
          <Layers size={26} aria-hidden="true" />

          <span className="brand__name">
            InvoiceFlow.
          </span>
        </Link>

        <div className="payment-layout__security">
          <ShieldCheck size={18} aria-hidden="true" />
          <span>Secure checkout</span>
        </div>
      </header>

      <div className="payment-layout__content">
        {children}
      </div>

      <footer className="payment-layout__footer">
        <span>Powered by InvoiceFlow.</span>

        <p>Clarity in every transaction.</p>
      </footer>
    </main>
  );
}