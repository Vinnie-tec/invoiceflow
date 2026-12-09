import type { Metadata } from "next";
import Link from "next/link";

import {
  Plus,
  Search,
  FileText,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";

import { hasPermission } from "@/lib/auth/permissions";

import { getInvoices } from "@/features/invoices/queries";
import { formatMoney } from "@/features/invoices/money";

export const metadata: Metadata = {
  title: "Invoices",
};

export default async function InvoicesPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;

  searchParams: Promise<{
    q?: string | string[];
    page?: string | string[];
  }>;
}) {
  const { slug } = await params;
  const query = await searchParams;

  const search =
    typeof query.q === "string"
      ? query.q.trim().slice(0, 100)
      : "";

  const requestedPage =
    typeof query.page === "string"
      ? Number(query.page)
      : 1;

  const {
    invoices,
    total,
    totalPages,
    currentPage,
    workspace,
  } = await getInvoices(
    slug,
    search,
    requestedPage,
  );

  const canCreate = hasPermission(
    workspace.role,
    "invoices:create",
  );

  const basePath = `/dashboard/${slug}/invoices`;

  const today = new Date().toISOString().slice(0, 10);

  function pageHref(page: number) {
    const query = new URLSearchParams();

    if (search) {
      query.set("q", search);
    }

    query.set("page", String(page));

    return `${basePath}?${query.toString()}`;
  }

  return (
    <div className="invoices-page">
      <PageHeader
        eyebrow="Invoice management"
        title="Invoices."
        description="Create invoices, track balances and manage your billing."
        actions={
          canCreate ? (
            <Link
              href={`${basePath}/new`}
              className="button button--primary"
            >
              <Plus size={18} aria-hidden="true" />
              Create invoice
            </Link>
          ) : undefined
        }
      />

      <section className="invoice-directory">
        <header className="invoice-directory__header">
          <h2 className="invoice-directory__title">
            All invoices
          </h2>

          <span className="invoice-directory__count">
            {total} invoice(s)
          </span>
        </header>

        <form
          key={search}
          action={basePath}
          method="get"
          className="invoice-toolbar"
        >
          <div className="invoice-toolbar__search">
            <Search size={18} aria-hidden="true" />

            <input
              type="search"
              name="q"
              defaultValue={search}
              maxLength={100}
              placeholder="Search invoice number or client..."
              aria-label="Search invoices"
              className="invoice-toolbar__input"
            />
          </div>

          <button
            type="submit"
            className="button button--secondary"
          >
            Search
          </button>

          {search && (
            <Link
              href={basePath}
              className="invoice-toolbar__reset"
            >
              Clear search
            </Link>
          )}
        </form>

        {invoices.length === 0 ? (
          <EmptyState
            icon={<FileText size={32} />}
            title={
              search
                ? "No matching invoices."
                : "No invoices yet."
            }
            description={
              search
                ? "Try searching for another client or invoice number."
                : "Create your first invoice and start managing payments."
            }
            action={
              canCreate && !search ? (
                <Link
                  href={`${basePath}/new`}
                  className="button button--primary"
                >
                  <Plus size={18} aria-hidden="true" />
                  Create your first invoice
                </Link>
              ) : undefined
            }
          />
        ) : (
          <>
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
                    <th scope="col">Action</th>
                  </tr>
                </thead>

                <tbody>
                  {invoices.map((invoice) => {
                    const balance =
                      invoice.totalMinor - invoice.paidMinor;

                    const overdue =
                      (invoice.status === "ISSUED" ||
                        invoice.status === "PARTIALLY_PAID") &&
                      balance > BigInt(0) &&
                      invoice.dueDate
                        .toISOString()
                        .slice(0, 10) < today;

                    const status = overdue
                      ? "overdue"
                      : invoice.status
                          .toLowerCase()
                          .replaceAll("_", "-");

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
                            className={`status-badge status-badge--${status}`}
                          >
                            {overdue
                              ? "Overdue"
                              : invoice.status.replaceAll("_", " ")}
                          </span>
                        </td>

                        <td>
                          {new Intl.DateTimeFormat("en-GB", {
                            dateStyle: "medium",
                            timeZone: "UTC",
                          }).format(invoice.dueDate)}
                        </td>

                        <td className="invoice-table__amount">
                          {formatMoney(
                            invoice.totalMinor,
                            invoice.currency,
                          )}
                        </td>

                        <td>
                          {invoice.status === "DRAFT"
                            ? "—"
                            : formatMoney(
                                balance,
                                invoice.currency,
                              )}
                        </td>

                        <td>
                          <Link
                            href={`${basePath}/${invoice.id}`}
                            className="icon-button"
                            aria-label={`View ${invoice.number ?? "draft invoice"}`}
                          >
                            <ArrowUpRight
                              size={18}
                              aria-hidden="true"
                            />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <nav
              className="pagination"
              aria-label="Invoice pagination"
            >
              <span className="pagination__summary">
                Page {currentPage} of {totalPages}
              </span>

              <div className="pagination__controls">
                {currentPage > 1 && (
                  <Link
                    href={pageHref(currentPage - 1)}
                    className="icon-button pagination__button"
                    aria-label="Previous page"
                  >
                    <ChevronLeft size={18} aria-hidden="true" />
                  </Link>
                )}

                {currentPage < totalPages && (
                  <Link
                    href={pageHref(currentPage + 1)}
                    className="icon-button pagination__button"
                    aria-label="Next page"
                  >
                    <ChevronRight size={18} aria-hidden="true" />
                  </Link>
                )}
              </div>
            </nav>
          </>
        )}
      </section>
    </div>
  );
}