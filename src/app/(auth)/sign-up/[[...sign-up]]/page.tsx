import type { Metadata } from "next";
import { Suspense } from "react";
import { SignUp } from "@clerk/nextjs";

export const metadata: Metadata = {
  title: "Create an account",
  description: "Get started with InvoiceFlow.",
};

export default function SignUpPage() {
  return (
    <div className="auth-page auth-page--sign-up">
      <Suspense
        fallback={
          <div className="auth-page__loading" role="status">
            Loading registration...
          </div>
        }
      >
        <SignUp />
      </Suspense>
    </div>
  );
}