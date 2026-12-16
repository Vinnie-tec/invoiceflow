import {
  CURRENCIES,
  CURRENCY_LABELS,
  type Currency,
} from "@/features/organizations/types";

export function CurrencyFilter({
  currency,
  action,
}: {
  currency: Currency;
  action: string;
}) {
  return (
    <form
      key={currency}
      action={action}
      method="get"
      className="currency-filter"
    >
      <label
        htmlFor="report-currency"
        className="currency-filter__label"
      >
        Currency
      </label>

      <select
        id="report-currency"
        name="currency"
        defaultValue={currency}
        className="currency-filter__select"
      >
        {CURRENCIES.map((code) => (
          <option key={code} value={code}>
            {code} — {CURRENCY_LABELS[code]}
          </option>
        ))}
      </select>

      <button
        type="submit"
        className="button button--secondary currency-filter__apply"
      >
        Apply
      </button>
    </form>
  );
}