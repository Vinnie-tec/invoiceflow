import type { Metadata } from "next";
import { Suspense } from "react";
import { SignIn } from "@clerk/nextjs";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your InvoiceFlow account.",
};

export default function SignInPage() {
  return (
    <div className="auth-page auth-page--sign-in">
      <Suspense
        fallback={
          <div className="auth-page__loading" role="status">
            Loading sign in...
          </div>
        }
      >
        <SignIn />
      </Suspense>
    </div>
  );
}