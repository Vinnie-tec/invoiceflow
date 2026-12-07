"use client";

import { ClerkProvider } from "@clerk/nextjs";
import { useTheme } from "@/components/app-providers";
import type { ReactNode } from "react";

export function AuthProvider({
  children,
}: {
  children: ReactNode;
}) {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  return (
    <ClerkProvider
      appearance={{
        variables: {
          colorPrimary: isDark ? "#D4AF37" : "#A67C52",
          colorBackground: isDark ? "#14161A" : "#F9F8F6",
          colorForeground: isDark ? "#F4F4F5" : "#18181B",
          colorInput: isDark ? "#14161A" : "#F9F8F6",
          colorInputForeground: isDark ? "#F4F4F5" : "#18181B",
          borderRadius: "0.75rem",
          fontFamily: "inherit",
        },
        elements: {
          rootBox: "clerk-auth",
          cardBox: "clerk-auth__card-box",
          card: "clerk-auth__card",
          headerTitle: "clerk-auth__title",
          headerSubtitle: "clerk-auth__subtitle",
          formFieldInput: "clerk-auth__input",
          formFieldLabel: "clerk-auth__label",
          formButtonPrimary: "clerk-auth__submit",
          socialButtonsBlockButton: "clerk-auth__social",
          footerActionLink: "clerk-auth__link",
        },
      }}
    >
      {children}
    </ClerkProvider>
  );
}