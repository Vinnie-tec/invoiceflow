"use client";

import { useActionState } from "react";

import {
  Link2,
  Copy,
  ExternalLink,
  LoaderCircle,
} from "lucide-react";

import { useToast } from "@/components/app-providers";

import { generatePaymentLink } from "../actions";

import type { PaymentLinkState } from "../types";
import type { InvoiceTarget } from "@/features/invoices/types";

const initialState: PaymentLinkState = {
  status: "idle",
};

export function PaymentLinkButton({
  slug,
  target,
  hasExistingLink,
}: {
  slug: string;
  target: InvoiceTarget;
  hasExistingLink: boolean;
}) {
  const showToast = useToast();

  const [state, formAction, isPending] = useActionState(
    async (
      previousState: PaymentLinkState,
    ): Promise<PaymentLinkState> => {
      if (previousState.status === "success") {
        return previousState;
      }

      const result = await generatePaymentLink(
        slug,
        target,
      );

      if (result.status === "success") {
        showToast(result.message, "success");
      } else if (result.status === "error") {
        showToast(result.message, "error");
      }

      return result;
    },
    initialState,
  );

  async function copyLink() {
    if (state.status !== "success") return;

    try {
      await navigator.clipboard.writeText(state.url);

      showToast("Payment link copied.", "success");
    } catch {
      showToast(
        "Select and copy the link manually.",
        "info",
      );
    }
  }

  return (
    <section className="payment-link">
      <div className="payment-link__header">
        <Link2 size={24} aria-hidden="true" />

        <div>
          <h2 className="payment-link__title">
            Get paid online.
          </h2>

          <p className="payment-link__description">
            Share a secure payment link with your client.
          </p>
        </div>
      </div>

      {state.status === "success" ? (
        <div className="payment-link__result">
          <input
            className="payment-link__input"
            value={state.url}
            aria-label="Invoice payment link"
            readOnly
            onFocus={(event) => event.target.select()}
          />

          <div className="payment-link__actions">
            <button
              type="button"
              className="button button--primary"
              onClick={copyLink}
            >
              <Copy size={17} aria-hidden="true" />
              Copy link
            </button>

            <a
              href={state.url}
              target="_blank"
              rel="noopener noreferrer"
              className="button button--secondary"
            >
              <ExternalLink size={17} aria-hidden="true" />
              Open payment page
            </a>
          </div>

          <p className="payment-link__hint">
            This link expires after 30 days. Copy it now
            before leaving this page.
          </p>
        </div>
      ) : (
        <form action={formAction}>
          {hasExistingLink && (
            <p className="payment-link__warning">
              Generating another link will invalidate
              the previous link.
            </p>
          )}

          <button
            type="submit"
            className="button button--primary"
            disabled={isPending}
          >
            {isPending ? (
              <LoaderCircle
                size={18}
                className="button__spinner"
                aria-hidden="true"
              />
            ) : (
              <Link2 size={18} aria-hidden="true" />
            )}

            {isPending
              ? "Generating..."
              : hasExistingLink
                ? "Replace payment link"
                : "Generate payment link"}
          </button>

          {state.status === "error" && (
            <p className="payment-link__error" role="alert">
              {state.message}
            </p>
          )}
        </form>
      )}
    </section>
  );
}