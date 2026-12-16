import Link from "next/link";

import { ArrowUpRight, FileText } from "lucide-react";

import { EmptyState } from "@/components/ui/empty-state";

import { formatMoney } from "@/features/invoices/money";

import type { ReportInvoice } from "../queries";

type InvoiceSummaryTableProps = {
  slug: string;
  currency: string;
  today: string;
  title: string;
  invoices: ReportInvoice[];
  emptyMessage: string;
};

export function InvoiceSummaryTable({
  slug,
  currency,
  today,
  title,
  invoices,
  emptyMessage,
}: InvoiceSummaryTableProps) {
  const basePath = `/dashboard/${slug}/invoices`;

  return (
    <section className="analytics-panel invoice-summary">
      <header className="analytics-panel__header">
        <h2 className="analytics-panel__title">
          {title}
        </h2>

        <Link
          href={basePath}
          className="analytics-panel__link"
        >
          View invoices
          <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      </header>

      {invoices.length === 0 ? (
        <EmptyState
          icon={<FileText size={28} />}
          title={emptyMessage}
          description={`No matching invoices in ${currency}.`}
        />
      ) : (
        <div className="invoice-table-wrapper">
          <table className="invoice-table">
            <thead>
              <tr>
                <th scope="col">Invoice</th>
                <th scope="col">Client</th>
                <th scope="col">Status</th>
                <th scope="col">Due date</th>
                <th scope="col">Total</th>
                <th scope="col">Balance</th>
              </tr>
            </thead>

            <tbody>
              {invoices.map((invoice) => {
                const outstanding =
                  invoice.totalMinor - invoice.paidMinor;

                const payable =
                  invoice.status === "ISSUED" ||
                  invoice.status === "PARTIALLY_PAID";

                const overdue =
                  payable &&
                  outstanding > BigInt(0) &&
                  invoice.dueDate
                    .toISOString()
                    .slice(0, 10) < today;

                const displayStatus = overdue
                  ? "OVERDUE"
                  : invoice.status;

                return (
                  <tr
                    key={invoice.id}
                    className="invoice-table__row"
                  >
                    <td>
                      <Link
                        href={`${basePath}/${invoice.id}`}
                        className="invoice-table__number"
                      >
                        {invoice.number ?? "Draft"}
                      </Link>
                    </td>

                    <td>
                      {invoice.clientCompanyName ??
                        invoice.clientName}
                    </td>

                    <td>
                      <span
                        className={`status-badge status-badge--${displayStatus
                          .toLowerCase()
                          .replaceAll("_", "-")}`}
                      >
                        {displayStatus.replaceAll("_", " ")}
                      </span>
                    </td>

                    <td>
                      {new Intl.DateTimeFormat("en-GB", {
                        dateStyle: "medium",
                        timeZone: "UTC",
                      }).format(invoice.dueDate)}
                    </td>

                    <td>
                      {formatMoney(
                        invoice.totalMinor,
                        currency,
                      )}
                    </td>

                    <td>
                      {invoice.status === "DRAFT" ||
                      invoice.status === "VOID"
                        ? "—"
                        : formatMoney(
                            outstanding,
                            currency,
                          )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}