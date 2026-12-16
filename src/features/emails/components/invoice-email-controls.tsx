"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";

import {
  Mail,
  Send,
  Paperclip,
  Bell,
  LoaderCircle,
} from "lucide-react";

import { useToast } from "@/components/app-providers";

import {
  queueInvoiceEmail,
  setInvoiceReminders,
} from "../actions";

import type {
  InvoiceTarget,
} from "@/features/invoices/types";

type EmailState =
  Awaited<ReturnType<typeof queueInvoiceEmail>> | null;

type InvoiceEmailControlsProps = {
  slug: string;
  target: InvoiceTarget;
  recipient: string;
  invoiceNumber: string;
  remindersEnabled: boolean;
};

export function InvoiceEmailControls({
  slug,
  target,
  recipient,
  invoiceNumber,
  remindersEnabled,
}: InvoiceEmailControlsProps) {
  const router = useRouter();
  const showToast = useToast();

  const [state, formAction, isPending] =
    useActionState<EmailState, FormData>(
      async (_previousState, formData) => {
        const operation = formData.get("operation");

        if (
          operation !== "send" &&
          operation !== "reminders"
        ) {
          return {
            status: "error",
            message: "Invalid email operation.",
          };
        }

        try {
          const result =
            operation === "send"
              ? await queueInvoiceEmail(slug, target)
              : await setInvoiceReminders(
                  slug,
                  target,
                  !remindersEnabled,
                );

          showToast(result.message, result.status);

          if (result.status !== "error") {
            router.refresh();
          }

          return result;
        } catch {
          const message =
            "Unable to complete the request. Refresh and try again.";

          showToast(message, "error");

          return {
            status: "error",
            message,
          };
        }
      },
      null,
    );

  return (
    <section className="invoice-email">
      <header className="invoice-email__header">
        <Mail size={24} aria-hidden="true" />

        <div className="invoice-email__intro">
          <h2 className="invoice-email__title">
            Invoice delivery.
          </h2>

          <p className="invoice-email__description">
            Send a professional invoice directly to your
            client.
          </p>
        </div>
      </header>

      <form
        action={formAction}
        className="invoice-email__form"
        aria-busy={isPending}
      >
        <div className="invoice-email__recipient">
          <span className="invoice-email__label">
            Recipient
          </span>

          <strong>{recipient}</strong>

          <div className="invoice-email__attachment">
            <Paperclip size={16} aria-hidden="true" />

            <span>{invoiceNumber}.pdf included</span>
          </div>
        </div>

        <button
          type="submit"
          name="operation"
          value="send"
          className="button button--primary invoice-email__send"
          disabled={isPending}
        >
          {isPending ? (
            <LoaderCircle
              size={18}
              className="button__spinner"
              aria-hidden="true"
            />
          ) : (
            <Send size={18} aria-hidden="true" />
          )}

          Queue invoice email
        </button>

        <div className="invoice-reminders">
          <div className="invoice-reminders__content">
            <Bell size={21} aria-hidden="true" />

            <div>
              <h3 className="invoice-reminders__title">
                Automatic reminders
              </h3>

              <p className="invoice-reminders__description">
                Send a reminder every seven days while
                this invoice remains overdue.
              </p>
            </div>
          </div>

          <button
            type="submit"
            name="operation"
            value="reminders"
            role="switch"
            aria-label="Automatic payment reminders"
            aria-checked={remindersEnabled}
            disabled={isPending}
            className={`reminder-switch${
              remindersEnabled
                ? " reminder-switch--active"
                : ""
            }`}
          >
            <span
              className="reminder-switch__thumb"
              aria-hidden="true"
            />

            <span className="reminder-switch__label">
              {remindersEnabled ? "On" : "Off"}
            </span>
          </button>
        </div>

        {state?.status === "error" && (
          <p className="invoice-email__error" role="alert">
            {state.message}
          </p>
        )}

        <p className="invoice-email__hint">
          Reminders begin after the original invoice email
          has been accepted. They stop when the invoice
          is fully paid.
        </p>

        <p className="invoice-email__environment">
          Test environment — delivery is restricted to
          the configured test recipient.
        </p>
      </form>
    </section>
  );
}