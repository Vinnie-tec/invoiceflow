import Link from "next/link";

import {
  Wallet,
  FileText,
  Clock3,
  CircleAlert,
  Plus,
  ArrowUpRight,
} from "lucide-react";

import { PageHeader } from "@/components/ui/page-header";

import { hasPermission } from "@/lib/auth/permissions";
import { formatMoney } from "@/features/invoices/money";

import type { getFinancialReport } from "../queries";

import { CurrencyFilter } from "./currency-filter";
import { CollectionChart } from "./collection-chart";
import { AgingReport } from "./aging-report";
import { InvoiceSummaryTable } from "./invoice-summary-table";

type FinancialOverviewProps = {
  data: Awaited<ReturnType<typeof getFinancialReport>>;
  mode: "dashboard" | "reports";
  firstName?: string | null;
};

export function FinancialOverview({
  data,
  mode,
  firstName,
}: FinancialOverviewProps) {
  const {
    workspace,
    currency,
    collectedMinor,
    allocatedMinor,
    outstandingMinor,
    overdueMinor,
    unappliedMinor,
  } = data;

  const slug = workspace.organization.slug;
  const basePath = `/dashboard/${slug}`;
  const isReports = mode === "reports";

  const money = (amount: bigint) =>
    formatMoney(amount, currency);

  const canCreate = hasPermission(
    workspace.role,
    "invoices:create",
  );

  const canViewReports = hasPermission(
    workspace.role,
    "reports:view",
  );

  const metrics = [
    {
      label: "Payments collected",
      amount: collectedMinor,
      description: "All successful payments",
      icon: Wallet,
      variant: "collections",
    },
    {
      label: "Outstanding balance",
      amount: outstandingMinor,
      description: "Unpaid issued invoices",
      icon: FileText,
      variant: "outstanding",
    },
    {
      label: "Overdue balance",
      amount: overdueMinor,
      description: "Past their payment due date",
      icon: Clock3,
      variant: "overdue",
    },
    {
      label: "Unapplied payments",
      amount: unappliedMinor,
      description: "Amounts requiring reconciliation",
      icon: CircleAlert,
      variant: "unapplied",
    },
  ];

  const statuses = [
    { key: "DRAFT", label: "Draft" },
    { key: "ISSUED", label: "Issued" },
    { key: "PARTIALLY_PAID", label: "Partially paid" },
    { key: "PAID", label: "Paid" },
    { key: "VOID", label: "Void" },
  ] as const;

  const invoiceCount = data.statusCounts.reduce(
    (total, item) => total + item._count._all,
    0,
  );

  return (
    <div
      className={`financial-overview financial-overview--${mode}`}
    >
      <PageHeader
        title={
          isReports
            ? "Financial reports."
            : firstName
              ? `Welcome back, ${firstName}.`
              : "Financial overview."
        }
        description={
          isReports
            ? "Understand collections and outstanding receivables."
            : `Here's how ${workspace.organization.name} is performing.`
        }
        actions={
          <div className="financial-overview__actions">
            <CurrencyFilter
              currency={currency}
              action={
                isReports
                  ? `${basePath}/reports`
                  : basePath
              }
            />

            {!isReports && canCreate && (
              <Link
                href={`${basePath}/invoices/new`}
                className="button button--primary"
              >
                <Plus size={18} aria-hidden="true" />
                Create invoice
              </Link>
            )}
          </div>
        }
      />

      <div
        className="financial-overview__environment"
        role="status"
      >
        Test environment — financial figures represent
        simulated payment activity.
      </div>

      <section
        className="financial-metrics"
        aria-label={`Financial summary in ${currency}`}
      >
        {metrics.map((metric) => {
          const Icon = metric.icon;

          return (
            <article
              key={metric.variant}
              className={`summary-card financial-metric financial-metric--${metric.variant}`}
            >
              <div className="summary-card__header">
                <span className="summary-card__label">
                  {metric.label}
                </span>

                <div className="summary-card__icon">
                  <Icon size={21} aria-hidden="true" />
                </div>
              </div>

              <strong className="summary-card__value">
                {money(metric.amount)}
              </strong>

              <p className="summary-card__description">
                {metric.description}
              </p>
            </article>
          );
        })}
      </section>

      <section className="financial-overview__analytics">
        <CollectionChart
          points={data.monthly}
          currency={currency}
        />

        <AgingReport
          buckets={data.buckets}
          outstandingMinor={outstandingMinor}
          overdueMinor={overdueMinor}
          currency={currency}
        />
      </section>

      <section className="analytics-panel collection-breakdown">
        <header className="analytics-panel__header">
          <h2 className="analytics-panel__title">
            Payment allocation
          </h2>

          <Link
            href={`${basePath}/payments`}
            className="analytics-panel__link"
          >
            View payments
            <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </header>

        <dl className="collection-breakdown__grid">
          <div className="collection-breakdown__item">
            <dt>Collected</dt>
            <dd>{money(collectedMinor)}</dd>
          </div>

          <div className="collection-breakdown__item">
            <dt>Allocated to invoices</dt>
            <dd>{money(allocatedMinor)}</dd>
          </div>

          <div className="collection-breakdown__item">
            <dt>Unapplied</dt>
            <dd>{money(unappliedMinor)}</dd>
          </div>
        </dl>
      </section>

      {!isReports && (
        <section className="analytics-panel invoice-breakdown">
          <header className="analytics-panel__header">
            <h2 className="analytics-panel__title">
              Invoice status
            </h2>

            <span className="analytics-panel__count">
              {invoiceCount} invoices
            </span>
          </header>

          <div className="invoice-breakdown__items">
            {statuses.map((status) => {
              const count =
                data.statusCounts.find(
                  (item) => item.status === status.key,
                )?._count._all ?? 0;

              const percentage =
                invoiceCount > 0
                  ? (count / invoiceCount) * 100
                  : 0;

              return (
                <div
                  key={status.key}
                  className="invoice-breakdown__item"
                >
                  <div className="invoice-breakdown__header">
                    <span>{status.label}</span>
                    <strong>{count}</strong>
                  </div>

                  <div
                    className="invoice-breakdown__track"
                    aria-hidden="true"
                  >
                    <div
                      className={`invoice-breakdown__fill invoice-breakdown__fill--${status.key
                        .toLowerCase()
                        .replaceAll("_", "-")}`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <InvoiceSummaryTable
        slug={slug}
        currency={currency}
        today={data.today}
        title={
          isReports
            ? "Oldest overdue invoices (up to 20)"
            : "Recent invoices"
        }
        invoices={
          isReports
            ? data.overdueInvoices
            : data.recentInvoices
        }
        emptyMessage={
          isReports
            ? "No overdue invoices."
            : "No invoices yet."
        }
      />

      {!isReports && canViewReports && (
        <div className="financial-overview__footer">
          <Link
            href={`${basePath}/reports?currency=${currency}`}
            className="button button--secondary"
          >
            View financial reports
            <ArrowUpRight size={17} aria-hidden="true" />
          </Link>
        </div>
      )}
    </div>
  );
}