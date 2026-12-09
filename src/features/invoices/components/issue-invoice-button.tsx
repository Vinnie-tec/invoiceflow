"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";

import {
  ArrowUpRight,
  LoaderCircle,
  ShieldCheck,
} from "lucide-react";

import { useToast } from "@/components/app-providers";
import { issueInvoice } from "../actions";

import type {
  InvoiceActionState,
  InvoiceTarget,
} from "../types";

const initialState: InvoiceActionState = {
  status: "idle",
};

export function IssueInvoiceButton({
  slug,
  target,
}: {
  slug: string;
  target: InvoiceTarget;
}) {
  const router = useRouter();
  const showToast = useToast();

  const [confirming, setConfirming] = useState(false);

  const [state, formAction, isPending] = useActionState(
    async (
      previousState: InvoiceActionState,
    ): Promise<InvoiceActionState> => {
      if (previousState.status === "success") {
        return previousState;
      }

      const result = await issueInvoice(slug, target);

      if (result.status === "error") {
        showToast(result.message, "error");
      }

      if (result.status === "success") {
        showToast(result.message, "success");
        router.refresh();
      }

      return result;
    },
    initialState,
  );

  const disabled =
    isPending || state.status === "success";

  if (!confirming) {
    return (
      <button
        type="button"
        className="button button--primary"
        onClick={() => setConfirming(true)}
      >
        <ArrowUpRight size={18} aria-hidden="true" />
        Issue invoice
      </button>
    );
  }

  return (
    <form
      action={formAction}
      className="invoice-issue-confirmation"
      aria-busy={disabled}
    >
      <ShieldCheck size={24} aria-hidden="true" />

      <h3 className="invoice-issue-confirmation__title">
        Ready to issue?
      </h3>

      <p className="invoice-issue-confirmation__description">
        An invoice number will be assigned and billing
        details will no longer be editable.
      </p>

      {state.status === "error" && (
        <p className="invoice-form__error" role="alert">
          {state.message}
        </p>
      )}

      <div className="invoice-issue-confirmation__actions">
        <button
          type="button"
          className="button button--secondary"
          disabled={disabled}
          onClick={() => setConfirming(false)}
        >
          Cancel
        </button>

        <button
          type="submit"
          className="button button--primary"
          disabled={disabled}
        >
          {disabled && (
            <LoaderCircle
              size={18}
              className="button__spinner"
              aria-hidden="true"
            />
          )}

          {disabled
            ? "Issuing invoice..."
            : "Confirm and issue"}
        </button>
      </div>
    </form>
  );
}