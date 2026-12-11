"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";

import {
  RefreshCw,
  LoaderCircle,
} from "lucide-react";

import { useToast } from "@/components/app-providers";

import {
  refreshWorkspacePayment,
} from "../recovery";

import type { PaymentRefreshState } from "../types";

const initialState: PaymentRefreshState = {
  status: "idle",
};

export function RefreshPaymentButton({
  slug,
  paymentId,
}: {
  slug: string;
  paymentId: string;
}) {
  const router = useRouter();
  const showToast = useToast();

  const [, formAction, isPending] = useActionState<
    PaymentRefreshState,
    FormData
  >(
    async () => {
      const result = await refreshWorkspacePayment(
        slug,
        paymentId,
      );

      if (result.status !== "idle") {
        showToast(result.message, result.status);
      }

      if (
        result.status === "success" ||
        result.status === "info"
      ) {
        router.refresh();
      }

      return result;
    },
    initialState,
  );

  return (
    <form
      action={formAction}
      className="payment-refresh"
    >
      <button
        type="submit"
        className="button button--secondary payment-refresh__button"
        disabled={isPending}
        aria-busy={isPending}
      >
        {isPending ? (
          <LoaderCircle
            size={16}
            className="button__spinner"
            aria-hidden="true"
          />
        ) : (
          <RefreshCw
            size={16}
            aria-hidden="true"
          />
        )}

        <span>
          {isPending ? "Checking..." : "Check status"}
        </span>
      </button>
    </form>
  );
}