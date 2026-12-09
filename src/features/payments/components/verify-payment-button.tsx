"use client";

import { useActionState } from "react";

import {
  ShieldCheck,
  CheckCircle2,
  LoaderCircle,
} from "lucide-react";

import { useToast } from "@/components/app-providers";
import { verifyPayment } from "../actions";

import type { PaymentVerificationState } from "../types";

const initialState: PaymentVerificationState = {
  status: "idle",
};

export function VerifyPaymentButton({
  reference,
}: {
  reference: string;
}) {
  const showToast = useToast();

  const [state, formAction, isPending] = useActionState(
    async (
      previousState: PaymentVerificationState,
    ): Promise<PaymentVerificationState> => {
      if (previousState.status === "success") {
        return previousState;
      }

      const result = await verifyPayment(reference);

      if (result.status === "success") {
        showToast(result.message, "success");
      } else if (result.status === "error") {
        showToast(result.message, "error");
      }

      return result;
    },
    initialState,
  );

  if (state.status === "success") {
    return (
      <div className="payment-result payment-result--success">
        <div className="payment-result__icon">
          <CheckCircle2 size={48} aria-hidden="true" />
        </div>

        <h2 className="payment-result__title">
          Payment confirmed.
        </h2>

        <p className="payment-result__message">
          {state.message}
        </p>

        <p className="payment-result__reference">
          Reference: {reference}
        </p>

        <p className="payment-result__hint">
          You can safely close this page.
        </p>
      </div>
    );
  }

  return (
    <form
      action={formAction}
      className="payment-verification"
      aria-busy={isPending}
    >
      <div className="payment-verification__icon">
        <ShieldCheck size={42} aria-hidden="true" />
      </div>

      <h2>Confirm your payment.</h2>

      <p>
        Verify your transaction securely with our
        payment provider.
      </p>

      {state.status === "error" && (
        <p
          className="payment-verification__error"
          role="alert"
        >
          {state.message}
        </p>
      )}

      <button
        type="submit"
        className="button button--primary"
        disabled={isPending}
      >
        {isPending && (
          <LoaderCircle
            size={18}
            className="button__spinner"
            aria-hidden="true"
          />
        )}

        {isPending
          ? "Verifying..."
          : state.status === "error"
            ? "Try verification again"
            : "Verify payment"}
      </button>
    </form>
  );
}