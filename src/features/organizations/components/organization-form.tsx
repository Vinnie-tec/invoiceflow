"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";

import {
  ArrowRight,
  Building2,
  Globe2,
  LoaderCircle,
  Wallet,
} from "lucide-react";

import { useToast } from "@/components/app-providers";

import { createOrganization } from "../actions";

import {
  CURRENCIES,
  CURRENCY_LABELS,
  type OrganizationActionState,
} from "../types";

const initialState: OrganizationActionState = {
  status: "idle",
};

function generateSlug(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50)
    .replace(/-+$/g, "");
}

export function OrganizationForm() {
  const router = useRouter();
  const showToast = useToast();

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [currency, setCurrency] = useState("NGN");

  const [state, formAction, isPending] = useActionState(
    async (
      _previousState: OrganizationActionState,
      formData: FormData,
    ): Promise<OrganizationActionState> => {
      const result = await createOrganization(formData);

      if (result.status === "error") {
        showToast(result.message, "error");
      }

      if (result.status === "success") {
        showToast(result.message, "success");

        router.replace(`/dashboard/${result.slug}`);
      }

      return result;
    },
    initialState,
  );

  const isSubmitting =
    isPending || state.status === "success";

  function handleNameChange(value: string) {
    setName(value);

    if (!slugEdited) {
      setSlug(generateSlug(value));
    }
  }

  return (
    <form
      action={formAction}
      className="organization-form"
      aria-busy={isSubmitting}
    >
      <fieldset
        disabled={isSubmitting}
        className="organization-form__fieldset"
      >
        <div className="form-field">
          <label
            htmlFor="organization-name"
            className="form-field__label"
          >
            Business name
          </label>

          <div className="form-field__control">
            <Building2
              size={18}
              className="form-field__icon"
              aria-hidden="true"
            />

            <input
              id="organization-name"
              name="name"
              type="text"
              value={name}
              onChange={(event) =>
                handleNameChange(event.target.value)
              }
              placeholder="e.g. Acme Studio"
              autoComplete="organization"
              minLength={2}
              maxLength={80}
              className="form-field__input"
              required
            />
          </div>
        </div>

        <div className="form-field">
          <label
            htmlFor="organization-slug"
            className="form-field__label"
          >
            Workspace URL
          </label>

          <div className="form-field__control form-field__control--slug">
            <Globe2
              size={18}
              className="form-field__icon"
              aria-hidden="true"
            />

            <span className="form-field__prefix">
              /dashboard/
            </span>

            <input
              id="organization-slug"
              name="slug"
              type="text"
              value={slug}
              onChange={(event) => {
                setSlugEdited(true);
                setSlug(event.target.value);
              }}
              placeholder="acme-studio"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              minLength={3}
              maxLength={50}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              aria-describedby="workspace-slug-hint"
              className="form-field__input"
              required
            />
          </div>

          <p
            id="workspace-slug-hint"
            className="form-field__hint"
          >
            Use lowercase letters, numbers and hyphens.
          </p>
        </div>

        <div className="form-field">
          <label
            htmlFor="organization-currency"
            className="form-field__label"
          >
            Default currency
          </label>

          <div className="form-field__control">
            <Wallet
              size={18}
              className="form-field__icon"
              aria-hidden="true"
            />

            <select
              id="organization-currency"
              name="defaultCurrency"
              value={currency}
              onChange={(event) =>
                setCurrency(event.target.value)
              }
              className="form-field__select"
              required
            >
              {CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {code} — {CURRENCY_LABELS[code]}
                </option>
              ))}
            </select>
          </div>

          <p className="form-field__hint">
            Your workspace&apos;s preferred currency.
            Individual invoices can use other currencies.
          </p>
        </div>

        {state.status === "error" && (
          <p
            className="organization-form__error"
            role="alert"
          >
            {state.message}
          </p>
        )}

        <button
          type="submit"
          className="button button--primary organization-form__submit"
          disabled={isSubmitting}
        >
          <span>
            {isSubmitting
              ? "Creating workspace..."
              : "Create workspace"}
          </span>

          {isSubmitting ? (
            <LoaderCircle
              size={18}
              className="organization-form__spinner"
              aria-hidden="true"
            />
          ) : (
            <ArrowRight size={18} aria-hidden="true" />
          )}
        </button>
      </fieldset>
    </form>
  );
}