import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ScrollText, ChevronLeft, ChevronRight } from "lucide-react";

import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { getAuditLogs } from "@/features/administration/queries";

export const metadata: Metadata = {
  title: "Audit log",
};

type AuditPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    page?: string | string[];
  }>;
};

async function AuditContent({ params, searchParams }: AuditPageProps) {
  const { slug } = await params;
  const query = await searchParams;

  const requestedPage =
    typeof query.page === "string" ? Number(query.page) : 1;

  const { logs, page, hasNextPage } = await getAuditLogs(slug, requestedPage);

  const basePath = `/dashboard/${slug}/audit`;

  return (
    <div className="audit-page">
      <PageHeader
        title="Audit log."
        description="Review financial and administrative activity in your workspace."
      />

      {logs.length === 0 ? (
        <EmptyState
          icon={<ScrollText size={32} />}
          title="No activity available."
          description="Workspace changes will appear here."
        />
      ) : (
        <section className="audit-list">
          {logs.map((log) => {
            const actorName = log.actor
              ? [log.actor.firstName, log.actor.lastName]
                  .filter(Boolean)
                  .join(" ") || log.actor.email
              : "System";

            const action = log.action.toLowerCase().replaceAll("_", " ");

            return (
              <article key={log.id} className="audit-item">
                <div className="audit-item__icon">
                  <ScrollText size={20} aria-hidden="true" />
                </div>

                <div className="audit-item__content">
                  <h2 className="audit-item__title">
                    {action.charAt(0).toUpperCase() + action.slice(1)}
                  </h2>

                  <p className="audit-item__actor">
                    {actorName} · {log.entityType}
                  </p>

                  <time
                    dateTime={log.createdAt.toISOString()}
                    className="audit-item__time"
                  >
                    {new Intl.DateTimeFormat("en-GB", {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: "UTC",
                    }).format(log.createdAt)}
                    {" UTC"}
                  </time>

                  <details className="audit-item__details">
                    <summary>View event details</summary>

                    <dl className="audit-item__metadata">
                      <div>
                        <dt>Entity ID</dt>
                        <dd>{log.entityId}</dd>
                      </div>

                      <div>
                        <dt>Event ID</dt>
                        <dd>{log.id}</dd>
                      </div>
                    </dl>

                    {log.metadata !== null && (
                      <pre className="audit-item__payload">
                        {JSON.stringify(log.metadata, null, 2)}
                      </pre>
                    )}
                  </details>
                </div>

                {log.entityType === "Invoice" && (
                  <Link
                    href={`/dashboard/${slug}/invoices/${log.entityId}`}
                    className="audit-item__link"
                  >
                    View invoice
                  </Link>
                )}
              </article>
            );
          })}
        </section>
      )}

      <nav className="pagination" aria-label="Audit log pagination">
        {page > 1 && (
          <Link
            href={`${basePath}?page=${page - 1}`}
            className="icon-button pagination__button"
            aria-label="Previous page"
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </Link>
        )}

        <span>Page {page}</span>

        {hasNextPage && (
          <Link
            href={`${basePath}?page=${page + 1}`}
            className="icon-button pagination__button"
            aria-label="Next page"
          >
            <ChevronRight size={18} aria-hidden="true" />
          </Link>
        )}
      </nav>
    </div>
  );
}

export default function AuditPage({ params, searchParams }: AuditPageProps) {
  return (
    <Suspense
      fallback={
        <div className="audit-page" aria-busy="true">
          <PageHeader
            title="Audit log."
            description="Review financial and administrative activity in your workspace."
          />
          <p>Loading audit activity...</p>
        </div>
      }
    >
      <AuditContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}