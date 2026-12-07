"use client";

import { useActionState, useState } from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  UserRound,
  MapPin,
  NotebookPen,
  LoaderCircle,
  Check,
} from "lucide-react";

import { useToast } from "@/components/app-providers";
import { saveClient } from "../actions";

import type {
  ClientValues,
  ClientActionState,
} from "../types";

type ClientFormProps = {
  slug: string;

  client?: {
    id: string;
    version: number;
  } & {
    [K in keyof ClientValues]: string | null;
  };
};

type Field = {
  name: keyof ClientValues;
  label: string;
  type?: "text" | "email" | "tel";
  required?: boolean;
  maxLength: number;
  multiline?: boolean;
  placeholder?: string;
};

const contactFields: Field[] = [
  {
    name: "name",
    label: "Full name",
    required: true,
    maxLength: 100,
    placeholder: "e.g. Sarah Johnson",
  },
  {
    name: "email",
    label: "Email address",
    type: "email",
    required: true,
    maxLength: 254,
    placeholder: "name@company.com",
  },
  {
    name: "companyName",
    label: "Company name",
    maxLength: 120,
    placeholder: "e.g. Acme Studio",
  },
  {
    name: "phone",
    label: "Phone number",
    type: "tel",
    maxLength: 40,
    placeholder: "+234...",
  },
];

const billingFields: Field[] = [
  {
    name: "address",
    label: "Street address",
    maxLength: 500,
    multiline: true,
  },
  { name: "city", label: "City", maxLength: 100 },
  { name: "state", label: "State / Region", maxLength: 100 },
  { name: "country", label: "Country", maxLength: 100 },
  { name: "postalCode", label: "Postal code", maxLength: 20 },
  { name: "taxId", label: "Tax identification number", maxLength: 100 },
];

const initialState: ClientActionState = {
  status: "idle",
};

export function ClientForm({
  slug,
  client,
}: ClientFormProps) {
  const router = useRouter();
  const showToast = useToast();

  const basePath = `/dashboard/${slug}/clients`;

  const [values, setValues] = useState<ClientValues>({
    name: client?.name ?? "",
    email: client?.email ?? "",
    companyName: client?.companyName ?? "",
    phone: client?.phone ?? "",
    address: client?.address ?? "",
    city: client?.city ?? "",
    state: client?.state ?? "",
    country: client?.country ?? "",
    postalCode: client?.postalCode ?? "",
    taxId: client?.taxId ?? "",
    notes: client?.notes ?? "",
  });

  const [state, formAction, isPending] =
    useActionState(
      async (
        previousState: ClientActionState,
        formData: FormData,
      ): Promise<ClientActionState> => {
        if (previousState.status === "success") {
          return previousState;
        }

        const result = await saveClient(
          slug,
          client
            ? {
                id: client.id,
                version: client.version,
              }
            : null,
          formData,
        );

        if (result.status === "error") {
          showToast(result.message, "error");
        }

        if (result.status === "success") {
          showToast(result.message, "success");

          router.replace(basePath);
        }

        return result;
      },
      initialState,
    );

  const isSubmitting =
    isPending || state.status === "success";

  function updateField(
    name: keyof ClientValues,
    value: string,
  ) {
    setValues((current) => ({
      ...current,
      [name]: value,
    }));
  }

  function renderField(field: Field) {
    const id = `client-${field.name}`;

    return (
      <div
        key={field.name}
        className={`form-field${
          field.multiline
            ? " form-field--full"
            : ""
        }`}
      >
        <label
          htmlFor={id}
          className="form-field__label"
        >
          {field.label}

          {field.required && (
            <span className="form-field__required">
              {" "}*
            </span>
          )}
        </label>

        {field.multiline ? (
          <textarea
            id={id}
            name={field.name}
            className="form-field__textarea"
            value={values[field.name]}
            onChange={(event) =>
              updateField(
                field.name,
                event.target.value,
              )
            }
            maxLength={field.maxLength}
            placeholder={field.placeholder}
            rows={4}
            required={field.required}
          />
        ) : (
          <input
            id={id}
            name={field.name}
            type={field.type ?? "text"}
            className="form-field__input"
            value={values[field.name]}
            onChange={(event) =>
              updateField(
                field.name,
                event.target.value,
              )
            }
            maxLength={field.maxLength}
            placeholder={field.placeholder}
            required={field.required}
          />
        )}
      </div>
    );
  }

  return (
    <form
      action={formAction}
      className="client-form"
      aria-busy={isSubmitting}
    >
      <fieldset
        className="client-form__fieldset"
        disabled={isSubmitting}
      >
        <section className="form-section">
          <header className="form-section__header">
            <UserRound size={22} aria-hidden="true" />

            <div>
              <h2 className="form-section__title">
                Contact information
              </h2>

              <p className="form-section__description">
                Your client&apos;s primary contact details.
              </p>
            </div>
          </header>

          <div className="form-section__grid">
            {contactFields.map(renderField)}
          </div>
        </section>

        <section className="form-section">
          <header className="form-section__header">
            <MapPin size={22} aria-hidden="true" />

            <div>
              <h2 className="form-section__title">
                Billing information
              </h2>

              <p className="form-section__description">
                Details used when preparing invoices.
              </p>
            </div>
          </header>

          <div className="form-section__grid">
            {billingFields.map(renderField)}
          </div>
        </section>

        <section className="form-section">
          <header className="form-section__header">
            <NotebookPen size={22} aria-hidden="true" />

            <div>
              <h2 className="form-section__title">
                Additional notes
              </h2>

              <p className="form-section__description">
                Internal information about this client.
              </p>
            </div>
          </header>

          {renderField({
            name: "notes",
            label: "Notes",
            maxLength: 2000,
            multiline: true,
            placeholder: "Add any relevant internal notes...",
          })}
        </section>

        {state.status === "error" && (
          <p className="client-form__error" role="alert">
            {state.message}
          </p>
        )}

        <footer className="client-form__actions">
          <Link
            href={basePath}
            className="button button--secondary"
          >
            Cancel
          </Link>

          <button
            type="submit"
            disabled={isSubmitting}
            className="button button--primary"
          >
            {isSubmitting ? (
              <LoaderCircle
                size={18}
                className="button__spinner"
                aria-hidden="true"
              />
            ) : (
              <Check size={18} aria-hidden="true" />
            )}

            <span>
              {isSubmitting
                ? "Saving..."
                : client
                  ? "Save changes"
                  : "Save client"}
            </span>
          </button>
        </footer>
      </fieldset>
    </form>
  );
}