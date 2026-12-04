import type { Metadata } from "next";
import { AppProviders } from "../components/app-providers";
import "./globals.scss";

export const metadata: Metadata = {
  title: {
    default: "InvoiceFlow",
    template: "%s | InvoiceFlow",
  },
  description:
    "A modern invoicing and payment reconciliation platform for businesses.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}