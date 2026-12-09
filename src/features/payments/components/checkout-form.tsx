"use client";

import { useActionState, useState } from "react";

import {
  ArrowRight,
  LockKeyhole,
  LoaderCircle,
} from "lucide-react";

import { useToast } from "@/components/app-providers";

import {
  formatMoney,
  minorToMajor,
} from "@/features/invoices/money";

import { initializeCheckout } from "../actions";

import type { CheckoutActionState } from "../types";

const initialState: CheckoutActionState = {
  status: "idle",
};

type CheckoutFormProps = {
  token: string;
  balanceMinor: string;
  currency: string;
};

export function CheckoutForm({
  token,
  balanceMinor,
  currency,
}: CheckoutFormProps) {
  const showToast = useToast();

  const balance = BigInt(balanceMinor);

  const [mode, setMode] = useState<"full" | "partial">(
    "full",
  );

  const [partialAmount, setPartialAmount] = useState("");

  const [state, formAction, isPending] = useActionState(
    async (
      previousState: CheckoutActionState,
      formData: FormData,
    ): Promise<CheckoutActionState> => {
      if (previousState.status === "success") {
        return previousState;
      }

      const amount =
        formData.get("mode") === "full"
          ? minorToMajor(balance)
          : formData.get("partialAmount");

      const result = await initializeCheckout(
        token,
        amount,
      );

      if (result.status === "error") {
        showToast(result.message, "error");
      }

      if (result.status === "success") {
        window.location.assign(result.checkoutUrl);
      }

      return result;
    },
    initialState,
  );

  const disabled =
    isPending || state.status === "success";

  return (
    <form
      action={formAction}
      className="checkout-form"
      aria-busy={disabled}
    >
      <fieldset
        className="checkout-form__fieldset"
        disabled={disabled}
      >
        <legend className="checkout-form__legend">
          Choose your payment amount
        </legend>

        <label
          className={`payment-option${
            mode === "full"
              ? " payment-option--selected"
              : ""
          }`}
        >
          <input
            type="radio"
            name="mode"
            value="full"
            checked={mode === "full"}
            onChange={() => setMode("full")}
            className="payment-option__radio"
          />

          <div className="payment-option__content">
            <strong>Pay outstanding balance</strong>

            <span>
              {formatMoney(balance, currency)}
            </span>
          </div>
        </label>

        <label
          className={`payment-option${
            mode === "partial"
              ? " payment-option--selected"
              : ""
          }`}
        >
          <input
            type="radio"
            name="mode"
            value="partial"
            checked={mode === "partial"}
            onChange={() => setMode("partial")}
            className="payment-option__radio"
          />

          <div className="payment-option__content">
            <strong>Make a partial payment</strong>
            <span>Choose how much to pay today.</span>
          </div>
        </label>

        {mode === "partial" && (
          <div className="form-field">
            <label
              htmlFor="partial-amount"
              className="form-field__label"
            >
              Payment amount ({currency})
            </label>

            <input
              id="partial-amount"
              name="partialAmount"
              inputMode="decimal"
              placeholder="0.00"
              value={partialAmount}
              onChange={(event) =>
                setPartialAmount(event.target.value)
              }
              maxLength={13}
              className="form-field__input"
              required
            />

            <p className="form-field__hint">
              Minimum payment: ₦50.00
            </p>
          </div>
        )}

        {state.status === "error" && (
          <p className="checkout-form__error" role="alert">
            {state.message}
          </p>
        )}

        <button
          type="submit"
          className="button button--primary checkout-form__submit"
          disabled={disabled}
        >
          {disabled ? (
            <LoaderCircle
              size={18}
              className="button__spinner"
              aria-hidden="true"
            />
          ) : (
            <LockKeyhole size={18} aria-hidden="true" />
          )}

          <span>
            {disabled
              ? "Opening secure checkout..."
              : "Continue to payment"}
          </span>

          {!disabled && (
            <ArrowRight size={18} aria-hidden="true" />
          )}
        </button>
      </fieldset>
    </form>
  );
}