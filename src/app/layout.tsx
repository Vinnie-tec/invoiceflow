import type { Metadata } from "next";

import { AppProviders } from "@/components/app-providers";
import { AuthProvider } from "@/components/auth-provider";

import "./globals.scss";

export const metadata: Metadata = {
  title: {
    default: "InvoiceFlow",
    template: "%s | InvoiceFlow",
  },
  description:
    "Modern invoicing, intelligent payment reconciliation, and financial clarity for growing businesses.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <AppProviders>
          <AuthProvider>
            {children}
          </AuthProvider>
        </AppProviders>
      </body>
    </html>
  );
}