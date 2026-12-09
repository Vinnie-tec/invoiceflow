"use client";

import { useActionState, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  Plus,
  Trash2,
  Save,
  LoaderCircle,
  FileText,
  Calculator,
} from "lucide-react";

import { useToast } from "@/components/app-providers";

import {
  CURRENCIES,
  CURRENCY_LABELS,
  type Currency,
} from "@/features/organizations/types";

import { saveDraft } from "../actions";

import {
  calculateInvoice,
  formatMoney,
  minorToMajor,
} from "../money";

import type {
  InvoiceActionState,
  InvoiceClientOption,
  InvoiceDraftInput,
  InvoiceLineInput,
  InvoiceTarget,
} from "../types";

type InvoiceFormProps = {
  slug: string;
  clients: InvoiceClientOption[];
  initialValues: InvoiceDraftInput;
  target?: InvoiceTarget;
};

type EditorLine = InvoiceLineInput & {
  rowId: number;
};

const initialState: InvoiceActionState = {
  status: "idle",
};

export function InvoiceForm({
  slug,
  clients,
  initialValues,
  target,
}: InvoiceFormProps) {
  const router = useRouter();
  const showToast = useToast();

  const basePath = `/dashboard/${slug}/invoices`;

  const [clientId, setClientId] = useState(
    initialValues.clientId,
  );

  const [currency, setCurrency] = useState<Currency>(
    initialValues.currency,
  );

  const [dueDate, setDueDate] = useState(
    initialValues.dueDate,
  );

  const [discount, setDiscount] = useState(
    initialValues.discount,
  );

  const [taxRate, setTaxRate] = useState(
    initialValues.taxRate,
  );

  const [notes, setNotes] = useState(initialValues.notes);

  const [items, setItems] = useState<EditorLine[]>(
    initialValues.items.map((item, index) => ({
      ...item,
      rowId: index,
    })),
  );

  const nextRowId = useRef(initialValues.items.length);

  const [state, formAction, isPending] = useActionState<
    InvoiceActionState,
    FormData
  >(
    async (previousState, formData) => {
      if (previousState.status === "success") {
        return previousState;
      }

      const descriptions = formData.getAll("description");
      const quantities = formData.getAll("quantity");
      const prices = formData.getAll("unitPrice");

      const payload = {
        clientId: formData.get("clientId"),
        currency: formData.get("currency"),
        dueDate: formData.get("dueDate"),
        discount: formData.get("discount"),
        taxRate: formData.get("taxRate"),
        notes: formData.get("notes"),

        items: descriptions.map((description, index) => ({
          description,
          quantity: quantities[index],
          unitPrice: prices[index],
        })),
      };

      const result = await saveDraft(
        slug,
        target ?? null,
        payload,
      );

      if (result.status === "error") {
        showToast(result.message, "error");
      }

      if (result.status === "success") {
        showToast(result.message, "success");

        router.replace(`${basePath}/${result.id}`);
      }

      return result;
    },
    initialState,
  );

  const isSubmitting =
    isPending || state.status === "success";

  const selectedClient = clients.find(
    (client) => client.id === clientId,
  );

  let preview: ReturnType<typeof calculateInvoice> | null =
    null;

  let previewError = "";

  try {
    preview = calculateInvoice({
      items,
      discount,
      taxRate,
    });
  } catch (error) {
    previewError =
      error instanceof Error
        ? error.message
        : "Invalid invoice values.";
  }

  function addItem() {
    if (items.length >= 100) return;

    const rowId = nextRowId.current++;

    setItems((current) => [
      ...current,
      {
        rowId,
        description: "",
        quantity: "1",
        unitPrice: "0",
      },
    ]);
  }

  function removeItem(rowId: number) {
    setItems((current) =>
      current.length === 1
        ? current
        : current.filter((item) => item.rowId !== rowId),
    );
  }

  function updateItem(
    rowId: number,
    field: keyof InvoiceLineInput,
    value: string,
  ) {
    setItems((current) =>
      current.map((item) =>
        item.rowId === rowId
          ? { ...item, [field]: value }
          : item,
      ),
    );
  }

  return (
    <form
      action={formAction}
      className="invoice-form"
      aria-busy={isSubmitting}
    >
      <fieldset
        className="invoice-form__fieldset"
        disabled={isSubmitting}
      >
        <section className="form-section invoice-form__details">
          <header className="form-section__header">
            <FileText size={22} aria-hidden="true" />

            <div>
              <h2 className="form-section__title">
                Invoice information
              </h2>

              <p className="form-section__description">
                Select a client and configure your invoice.
              </p>
            </div>
          </header>

          <div className="form-section__grid">
            <div className="form-field">
              <label
                htmlFor="invoice-client"
                className="form-field__label"
              >
                Bill to
              </label>

              <select
                id="invoice-client"
                name="clientId"
                className="form-field__select"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                required
              >
                <option value="">Select a client</option>

                {clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.companyName || client.name}
                    {" — "}
                    {client.email}
                  </option>
                ))}
              </select>

              {selectedClient && (
                <p className="form-field__hint">
                  {selectedClient.name} · {selectedClient.email}
                </p>
              )}
            </div>

            <div className="form-field">
              <label
                htmlFor="invoice-currency"
                className="form-field__label"
              >
                Currency
              </label>

              <select
                id="invoice-currency"
                name="currency"
                className="form-field__select"
                value={currency}
                onChange={(e) =>
                  setCurrency(e.target.value as Currency)
                }
              >
                {CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {code} — {CURRENCY_LABELS[code]}
                  </option>
                ))}
              </select>

              <p className="form-field__hint">
                Changing currency does not convert prices.
              </p>
            </div>

            <div className="form-field">
              <label
                htmlFor="invoice-due-date"
                className="form-field__label"
              >
                Payment due date
              </label>

              <input
                id="invoice-due-date"
                name="dueDate"
                type="date"
                className="form-field__input"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <span className="form-field__label">
                Invoice number
              </span>

              <div className="invoice-form__number">
                Assigned when issued
              </div>
            </div>
          </div>
        </section>

        <section className="form-section invoice-form__items">
          <header className="invoice-items__header">
            <div>
              <h2 className="form-section__title">
                Line items
              </h2>

              <p className="form-section__description">
                Add the products or services you are billing.
              </p>
            </div>

            <span className="invoice-items__count">
              {items.length} item(s)
            </span>
          </header>

          <div className="invoice-items__table-wrapper">
            <table className="invoice-items__table">
              <thead>
                <tr>
                  <th scope="col">Description</th>
                  <th scope="col">Quantity</th>
                  <th scope="col">Unit price</th>
                  <th scope="col">Amount</th>
                  <th scope="col">Remove</th>
                </tr>
              </thead>

              <tbody>
                {items.map((item, index) => {
                  const line = preview?.items[index];

                  return (
                    <tr
                      key={item.rowId}
                      className="invoice-item"
                    >
                      <td>
                        <textarea
                          name="description"
                          aria-label={`Item ${index + 1} description`}
                          placeholder="Product or service"
                          className="invoice-item__description"
                          value={item.description}
                          onChange={(e) =>
                            updateItem(
                              item.rowId,
                              "description",
                              e.target.value,
                            )
                          }
                          maxLength={500}
                          rows={2}
                          required
                        />
                      </td>

                      <td>
                        <input
                          name="quantity"
                          inputMode="numeric"
                          aria-label={`Item ${index + 1} quantity`}
                          className="invoice-item__quantity"
                          value={item.quantity}
                          onChange={(e) =>
                            updateItem(
                              item.rowId,
                              "quantity",
                              e.target.value,
                            )
                          }
                          required
                        />
                      </td>

                      <td>
                        <input
                          name="unitPrice"
                          inputMode="decimal"
                          aria-label={`Item ${index + 1} unit price`}
                          className="invoice-item__price"
                          value={item.unitPrice}
                          onChange={(e) =>
                            updateItem(
                              item.rowId,
                              "unitPrice",
                              e.target.value,
                            )
                          }
                          placeholder="0.00"
                          required
                        />
                      </td>

                      <td className="invoice-item__amount">
                        {line
                          ? formatMoney(
                              line.amountMinor,
                              currency,
                            )
                          : "—"}
                      </td>

                      <td>
                        <button
                          type="button"
                          className="icon-button invoice-item__remove"
                          aria-label={`Remove item ${index + 1}`}
                          disabled={items.length === 1}
                          onClick={() => removeItem(item.rowId)}
                        >
                          <Trash2 size={17} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <button
            type="button"
            className="button button--secondary invoice-items__add"
            disabled={items.length >= 100}
            onClick={addItem}
          >
            <Plus size={18} aria-hidden="true" />
            Add line item
          </button>
        </section>

        <div className="invoice-form__bottom">
          <section className="form-section invoice-form__notes">
            <h2 className="form-section__title">
              Additional notes
            </h2>

            <label
              htmlFor="invoice-notes"
              className="form-field__label"
            >
              Payment instructions or terms
            </label>

            <textarea
              id="invoice-notes"
              name="notes"
              className="form-field__textarea"
              placeholder="Add payment terms or a message for your client..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={2000}
              rows={5}
            />
          </section>

          <section className="invoice-totals">
            <header className="invoice-totals__header">
              <Calculator size={21} aria-hidden="true" />
              <h2>Invoice summary</h2>
            </header>

            <div className="invoice-totals__row">
              <span>Subtotal</span>

              <strong>
                {preview
                  ? formatMoney(preview.subtotalMinor, currency)
                  : "—"}
              </strong>
            </div>

            <div className="form-field">
              <label
                htmlFor="invoice-discount"
                className="form-field__label"
              >
                Discount ({currency})
              </label>

              <input
                id="invoice-discount"
                name="discount"
                inputMode="decimal"
                className="form-field__input"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label
                htmlFor="invoice-tax"
                className="form-field__label"
              >
                Tax rate (%)
              </label>

              <input
                id="invoice-tax"
                name="taxRate"
                inputMode="decimal"
                className="form-field__input"
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
                required
              />
            </div>

            <div className="invoice-totals__row">
              <span>
                Tax
                {preview &&
                  ` (${minorToMajor(BigInt(preview.taxRateBps))}%)`}
              </span>

              <strong>
                {preview
                  ? formatMoney(preview.taxMinor, currency)
                  : "—"}
              </strong>
            </div>

            <div
              className="invoice-totals__grand"
              aria-live="polite"
            >
              <span>Total amount</span>

              <strong className="invoice-totals__amount">
                {preview
                  ? formatMoney(preview.totalMinor, currency)
                  : "—"}
              </strong>
            </div>

            {previewError && (
              <p className="invoice-totals__error">
                {previewError}
              </p>
            )}
          </section>
        </div>

        {state.status === "error" && (
          <p className="invoice-form__error" role="alert">
            {state.message}
          </p>
        )}

        <footer className="invoice-form__actions">
          <Link
            href={
              target
                ? `${basePath}/${target.id}`
                : basePath
            }
            className="button button--secondary"
          >
            Cancel
          </Link>

          <button
            type="submit"
            className="button button--primary"
            disabled={isSubmitting || !preview}
          >
            {isSubmitting ? (
              <LoaderCircle
                size={18}
                className="button__spinner"
                aria-hidden="true"
              />
            ) : (
              <Save size={18} aria-hidden="true" />
            )}

            {isSubmitting
              ? "Saving invoice..."
              : "Save draft"}
          </button>
        </footer>
      </fieldset>
    </form>
  );
}