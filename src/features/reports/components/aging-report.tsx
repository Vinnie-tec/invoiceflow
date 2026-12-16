import { Clock3 } from "lucide-react";

import { formatMoney } from "@/features/invoices/money";

import {
  calculateShare,
  type summarizeAging,
} from "../calculations";

type AgingReportProps =
  ReturnType<typeof summarizeAging> & {
    currency: string;
  };

export function AgingReport({
  buckets,
  outstandingMinor,
  overdueMinor,
  currency,
}: AgingReportProps) {
  return (
    <section className="analytics-panel aging-report">
      <header className="analytics-panel__header">
        <div>
          <h2 className="analytics-panel__title">
            Receivables aging
          </h2>

          <p className="analytics-panel__description">
            Outstanding balances grouped by days past due.
          </p>
        </div>

        <Clock3 size={22} aria-hidden="true" />
      </header>

      <div className="aging-report__total">
        <span className="aging-report__label">
          Total outstanding
        </span>

        <strong className="aging-report__amount">
          {formatMoney(outstandingMinor, currency)}
        </strong>
      </div>

      <div className="aging-report__buckets">
        {buckets.map((bucket) => {
          const percentage = calculateShare(
            bucket.amountMinor,
            outstandingMinor,
          );

          return (
            <div
              key={bucket.key}
              className={`aging-bucket aging-bucket--${bucket.key}`}
            >
              <div className="aging-bucket__header">
                <div>
                  <h3 className="aging-bucket__label">
                    {bucket.label}
                  </h3>

                  <span className="aging-bucket__count">
                    {bucket.count.toString()} invoice(s)
                  </span>
                </div>

                <strong className="aging-bucket__amount">
                  {formatMoney(bucket.amountMinor, currency)}
                </strong>
              </div>

              <div
                className="aging-bucket__track"
                aria-hidden="true"
              >
                <div
                  className="aging-bucket__fill"
                  style={{ width: `${percentage}%` }}
                />
              </div>

              <span className="aging-bucket__percentage">
                {percentage.toFixed(2)}% of outstanding
              </span>
            </div>
          );
        })}
      </div>

      <footer className="aging-report__footer">
        <span>Overdue balance</span>

        <strong>
          {formatMoney(overdueMinor, currency)}
        </strong>
      </footer>
    </section>
  );
}