"use client";

import {
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from "react";

import { useRouter } from "next/navigation";

import {
  LoaderCircle,
  Copy,
} from "lucide-react";

import { useToast } from "@/components/app-providers";

import type { AdminResult } from "../types";

type AdminFormProps = {
  action: (formData: FormData) => Promise<AdminResult>;
  children?: ReactNode;
  submitLabel: string;
  className?: string;
  variant?: "primary" | "secondary" | "danger";
};

export function AdminForm({
  action,
  children,
  submitLabel,
  className = "",
  variant = "primary",
}: AdminFormProps) {
  const router = useRouter();
  const showToast = useToast();

  const [result, setResult] = useState<AdminResult | null>(
    null,
  );

  const [isPending, startTransition] = useTransition();

  function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (isPending) return;

    const formData = new FormData(event.currentTarget);

    setResult(null);

    startTransition(async () => {
      try {
        const response = await action(formData);

        setResult(response);
        showToast(response.message, response.status);

        if (response.status === "success") {
          if (response.destination) {
            router.replace(response.destination);
          } else {
            router.refresh();
          }
        }
      } catch {
        const message =
          "Unable to complete this request. Refresh and try again.";

        setResult({
          status: "error",
          message,
        });

        showToast(message, "error");
      }
    });
  }

  async function copyInvitation() {
    if (
      result?.status !== "success" ||
      !result.inviteUrl
    ) {
      return;
    }

    try {
      await navigator.clipboard.writeText(result.inviteUrl);

      showToast("Invitation link copied.", "success");
    } catch {
      showToast("Select and copy the link manually.", "info");
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`admin-form ${className}`}
      aria-busy={isPending}
    >
      <fieldset
        className="admin-form__fieldset"
        disabled={isPending}
      >
        {children}

        {result?.status === "error" && (
          <p className="admin-form__error" role="alert">
            {result.message}
          </p>
        )}

        <button
          type="submit"
          className={`button button--${variant} admin-form__submit`}
          disabled={isPending}
        >
          {isPending && (
            <LoaderCircle
              size={17}
              className="button__spinner"
              aria-hidden="true"
            />
          )}

          {isPending ? "Processing..." : submitLabel}
        </button>
      </fieldset>

      {result?.status === "success" && result.inviteUrl && (
        <div className="invitation-result">
          <label className="invitation-result__label">
            Invitation link

            <input
              value={result.inviteUrl}
              readOnly
              onFocus={(event) => event.target.select()}
              className="form-field__input"
            />
          </label>

          <button
            type="button"
            className="button button--secondary"
            onClick={copyInvitation}
          >
            <Copy size={16} aria-hidden="true" />
            Copy link
          </button>

          <p className="invitation-result__hint">
            Share this link with the invited recipient.
            It expires after seven days.
          </p>
        </div>
      )}
    </form>
  );
}