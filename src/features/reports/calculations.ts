import {
  CURRENCIES,
  type Currency,
} from "../organizations/types";

export const AGING_BUCKETS = [
  { key: "current", label: "Not overdue" },
  { key: "1-30", label: "1–30 days overdue" },
  { key: "31-60", label: "31–60 days overdue" },
  { key: "61-plus", label: "61+ days overdue" },
] as const;

export type AgingBucket =
  (typeof AGING_BUCKETS)[number]["key"];

export type AgingRow = {
  bucket: AgingBucket;
  count: string;
  amountMinor: string;
};

export type MonthlyRow = {
  month: string;
  amountMinor: string;
};

export function resolveCurrency(
  requested: unknown,
  defaultCurrency: string,
): Currency {
  return (
    CURRENCIES.find((code) => code === requested) ??
    CURRENCIES.find((code) => code === defaultCurrency) ??
    "NGN"
  );
}

export function getMonthWindow(now = new Date()) {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();

  const periods = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(
      Date.UTC(year, month - 5 + index, 1),
    );

    return {
      key: date.toISOString().slice(0, 7),

      label: new Intl.DateTimeFormat("en-GB", {
        month: "short",
        year: "2-digit",
        timeZone: "UTC",
      }).format(date),

      start: date.toISOString().slice(0, 10),
    };
  });

  const end = new Date(Date.UTC(year, month + 1, 1))
    .toISOString()
    .slice(0, 10);

  return {
    periods,
    start: periods[0].start,
    end,
  };
}

export function buildMonthlySeries(
  rows: MonthlyRow[],
  now = new Date(),
) {
  const { periods } = getMonthWindow(now);

  const amounts = new Map(
    rows.map((row) => [row.month, row.amountMinor]),
  );

  return periods.map((period) => ({
    month: period.key,
    label: period.label,
    amountMinor: amounts.get(period.key) ?? "0",
  }));
}

export function summarizeAging(rows: AgingRow[]) {
  const buckets = AGING_BUCKETS.map((bucket) => {
    const row = rows.find(
      (item) => item.bucket === bucket.key,
    );

    return {
      ...bucket,
      count: BigInt(row?.count ?? "0"),
      amountMinor: BigInt(row?.amountMinor ?? "0"),
    };
  });

  const outstandingMinor = buckets.reduce(
    (total, bucket) => total + bucket.amountMinor,
    BigInt(0),
  );

  const overdueMinor = buckets
    .filter((bucket) => bucket.key !== "current")
    .reduce(
      (total, bucket) => total + bucket.amountMinor,
      BigInt(0),
    );

  return {
    buckets,
    outstandingMinor,
    overdueMinor,
  };
}

export function calculateShare(
  amount: bigint,
  total: bigint,
): number {
  if (total <= BigInt(0)) {
    return 0;
  }

  return (
    Number((amount * BigInt(10000)) / total) / 100
  );
}