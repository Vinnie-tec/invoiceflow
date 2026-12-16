import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";

import {
  Plus,
  Users,
  UserRoundCheck,
  Archive,
  Search,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";

import { hasPermission } from "@/lib/auth/permissions";
import { getClients } from "@/features/clients/queries";

import {
  CLIENTS_PER_PAGE,
  type ClientFilter,
} from "@/features/clients/types";

export const metadata: Metadata = {
  title: "Clients",
};

type ClientsPageProps = {
  params: Promise<{
    slug: string;
  }>;

  searchParams: Promise<{
    q?: string | string[];
    status?: string | string[];
    page?: string | string[];
  }>;
};

async function ClientsContent({
  params,
  searchParams,
}: ClientsPageProps) {
  const { slug } = await params;
  const query = await searchParams;

  const search =
    typeof query.q === "string"
      ? query.q.trim().slice(0, 100)
      : "";

  const filter: ClientFilter =
    query.status === "active" ||
    query.status === "archived"
      ? query.status
      : "all";

  const requestedPage =
    typeof query.page === "string"
      ? Number(query.page)
      : 1;

  const {
    clients,
    workspace,
    totalCount,
    activeCount,
    archivedCount,
    filteredCount,
    currentPage,
    totalPages,
  } = await getClients(slug, {
    search,
    filter,
    page: requestedPage,
  });

  const canManage = hasPermission(
    workspace.role,
    "clients:manage",
  );

  const basePath = `/dashboard/${slug}/clients`;

  const stats = [
    {
      label: "Total clients",
      value: totalCount,
      icon: Users,
    },
    {
      label: "Active clients",
      value: activeCount,
      icon: UserRoundCheck,
    },
    {
      label: "Archived clients",
      value: archivedCount,
      icon: Archive,
    },
  ];

  function getPageHref(page: number) {
    const urlParams = new URLSearchParams();

    if (search) {
      urlParams.set("q", search);
    }

    if (filter !== "all") {
      urlParams.set("status", filter);
    }

    urlParams.set("page", String(page));

    return `${basePath}?${urlParams.toString()}`;
  }

  return (
    <div className="clients-page">
      <PageHeader
        eyebrow="Relationship management"
        title="Clients."
        description="Build and manage your business relationships."
        actions={
          canManage ? (
            <Link
              href={`${basePath}/new`}
              className="button button--primary"
            >
              <Plus size={18} aria-hidden="true" />
              Add client
            </Link>
          ) : undefined
        }
      />

      <section
        className="client-stats"
        aria-label="Client statistics"
      >
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <article
              key={stat.label}
              className="summary-card client-stat"
            >
              <div className="summary-card__header">
                <span className="summary-card__label">
                  {stat.label}
                </span>

                <Icon size={20} aria-hidden="true" />
              </div>

              <strong className="summary-card__value">
                {stat.value}
              </strong>
            </article>
          );
        })}
      </section>

      <section className="client-directory">
        <form
          key={`${search}:${filter}`}
          action={basePath}
          method="get"
          className="client-toolbar"
        >
          <div className="client-toolbar__search">
            <Search size={18} aria-hidden="true" />

            <input
              type="search"
              name="q"
              aria-label="Search clients"
              placeholder="Search name, email or company..."
              defaultValue={search}
              maxLength={100}
              className="client-toolbar__input"
            />
          </div>

          <select
            name="status"
            defaultValue={filter}
            aria-label="Filter client status"
            className="client-toolbar__select"
          >
            <option value="all">All clients</option>
            <option value="active">Active clients</option>
            <option value="archived">Archived clients</option>
          </select>

          <button
            type="submit"
            className="button button--secondary"
          >
            Search
          </button>

          {(search || filter !== "all") && (
            <Link
              href={basePath}
              className="client-toolbar__reset"
            >
              Clear filters
            </Link>
          )}
        </form>

        {clients.length === 0 ? (
          <EmptyState
            icon={<Users size={32} />}
            title={
              totalCount === 0
                ? "No clients yet."
                : "No matching clients."
            }
            description={
              totalCount === 0
                ? "Add your first client to start preparing invoices."
                : "Try a different search or change your filters."
            }
            action={
              totalCount === 0 && canManage ? (
                <Link
                  href={`${basePath}/new`}
                  className="button button--primary"
                >
                  <Plus size={18} aria-hidden="true" />
                  Add your first client
                </Link>
              ) : undefined
            }
          />
        ) : (
          <>
            <div className="client-table-wrapper">
              <table className="client-table">
                <thead className="client-table__head">
                  <tr>
                    <th scope="col">Client</th>
                    <th scope="col">Company</th>
                    <th scope="col">Status</th>
                    <th scope="col">Date added</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>

                <tbody>
                  {clients.map((client) => (
                    <tr
                      key={client.id}
                      className="client-table__row"
                    >
                      <td>
                        <div className="client-identity">
                          <div
                            className="client-identity__avatar"
                            aria-hidden="true"
                          >
                            {client.name
                              .charAt(0)
                              .toUpperCase()}
                          </div>

                          <div className="client-identity__details">
                            <Link
                              href={`${basePath}/${client.id}`}
                              className="client-identity__name"
                            >
                              {client.name}
                            </Link>

                            <span className="client-identity__email">
                              {client.email}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td>{client.companyName ?? "—"}</td>

                      <td>
                        <span
                          className={`status-badge status-badge--${client.status.toLowerCase()}`}
                        >
                          {client.status === "ACTIVE"
                            ? "Active"
                            : "Archived"}
                        </span>
                      </td>

                      <td>
                        {new Intl.DateTimeFormat("en-GB", {
                          dateStyle: "medium",
                          timeZone: "UTC",
                        }).format(client.createdAt)}
                      </td>

                      <td>
                        <Link
                          href={`${basePath}/${client.id}`}
                          className="icon-button client-table__action"
                          aria-label={`View ${client.name}`}
                        >
                          <ArrowUpRight
                            size={18}
                            aria-hidden="true"
                          />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <nav
              className="pagination"
              aria-label="Client pagination"
            >
              <p className="pagination__summary">
                Showing{" "}
                {(currentPage - 1) * CLIENTS_PER_PAGE + 1}
                {" – "}
                {Math.min(
                  currentPage * CLIENTS_PER_PAGE,
                  filteredCount,
                )}
                {" of "}
                {filteredCount} clients
              </p>

              <div className="pagination__controls">
                {currentPage > 1 ? (
                  <Link
                    href={getPageHref(currentPage - 1)}
                    className="icon-button pagination__button"
                    aria-label="Previous page"
                  >
                    <ChevronLeft
                      size={18}
                      aria-hidden="true"
                    />
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="icon-button pagination__button"
                    aria-label="Previous page"
                    disabled
                  >
                    <ChevronLeft
                      size={18}
                      aria-hidden="true"
                    />
                  </button>
                )}

                <span className="pagination__page">
                  {currentPage} / {totalPages}
                </span>

                {currentPage < totalPages ? (
                  <Link
                    href={getPageHref(currentPage + 1)}
                    className="icon-button pagination__button"
                    aria-label="Next page"
                  >
                    <ChevronRight
                      size={18}
                      aria-hidden="true"
                    />
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="icon-button pagination__button"
                    aria-label="Next page"
                    disabled
                  >
                    <ChevronRight
                      size={18}
                      aria-hidden="true"
                    />
                  </button>
                )}
              </div>
            </nav>
          </>
        )}
      </section>
    </div>
  );
}

export default function ClientsPage(props: ClientsPageProps) {
  return (
    <Suspense
      fallback={
        <div className="page-loading" role="status">
          Loading clients...
        </div>
      }
    >
      <ClientsContent {...props} />
    </Suspense>
  );
}