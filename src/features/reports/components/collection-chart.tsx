"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

import { formatMoney } from "@/features/invoices/money";

type MonthlyPoint = {
  month: string;
  label: string;
  amountMinor: string;
};

export function CollectionChart({
  points,
  currency,
}: {
  points: MonthlyPoint[];
  currency: string;
}) {
  const data = points.map((point) => ({
    ...point,

    // Numeric approximation for chart coordinates only.
    amount: Number(BigInt(point.amountMinor)) / 100,

    // Exact amount for display.
    formattedAmount: formatMoney(
      BigInt(point.amountMinor),
      currency,
    ),
  }));

  const hasCollections = data.some(
    (point) => BigInt(point.amountMinor) > BigInt(0),
  );

  const formatAxis = new Intl.NumberFormat("en-GB", {
    notation: "compact",
    maximumFractionDigits: 1,
  });

  return (
    <section className="analytics-panel collection-chart">
      <header className="analytics-panel__header">
        <div>
          <h2 className="analytics-panel__title">
            Payment collections
          </h2>

          <p className="analytics-panel__description">
            Last six months by reconciliation date
          </p>
        </div>

        <span className="analytics-panel__currency">
          {currency}
        </span>
      </header>

      {!hasCollections ? (
        <div className="collection-chart__empty">
          <p>No successful payments in this period yet.</p>
        </div>
      ) : (
        <div className="collection-chart__canvas">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart
              data={data}
              margin={{
                top: 16,
                right: 12,
                bottom: 0,
                left: 0,
              }}
            >
              <CartesianGrid
                vertical={false}
                strokeDasharray="3 3"
                stroke="var(--chart-grid, #D8D3CA)"
              />

              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{
                  fontSize: 12,
                  fill: "currentColor",
                }}
              />

              <YAxis
                axisLine={false}
                tickLine={false}
                tickFormatter={(value: number) =>
                  formatAxis.format(value)
                }
                tick={{
                  fontSize: 12,
                  fill: "currentColor",
                }}
              />

              <Tooltip
                content={({ active, label }) => {
                  if (!active) return null;

                  const point = data.find(
                    (item) => item.label === label,
                  );

                  if (!point) return null;

                  return (
                    <div className="chart-tooltip">
                      <span className="chart-tooltip__label">
                        {point.label}
                      </span>

                      <strong className="chart-tooltip__value">
                        {point.formattedAmount}
                      </strong>

                      <span>Payments collected</span>
                    </div>
                  );
                }}
              />

              <Bar
                dataKey="amount"
                name="Collections"
                fill="var(--chart-accent, #A67C52)"
                radius={[6, 6, 0, 0]}
                maxBarSize={44}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      <details className="collection-chart__details">
        <summary>View monthly amounts</summary>

        <dl className="collection-chart__values">
          {data.map((point) => (
            <div
              key={point.month}
              className="collection-chart__value"
            >
              <dt>{point.label}</dt>
              <dd>{point.formattedAmount}</dd>
            </div>
          ))}
        </dl>
      </details>
    </section>
  );
}