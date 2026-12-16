import { Suspense } from "react";
import type { Metadata } from "next";

import { requireUser } from "@/lib/auth/current-user";
import { getFinancialReport } from "@/features/reports/queries";
import { FinancialOverview } from "@/features/reports/components/financial-overview";

export const metadata: Metadata = {
  title: "Financial overview",
};

type DashboardPageProps = {
  params: Promise<{
    slug: string;
  }>;
  searchParams: Promise<{
    currency?: string | string[];
  }>;
};

async function DashboardContent({ params, searchParams }: DashboardPageProps) {
  const { slug } = await params;
  const query = await searchParams;

  const [data, user] = await Promise.all([
    getFinancialReport(slug, query.currency, "dashboard:view"),
    requireUser(),
  ]);

  return (
    <FinancialOverview
      data={data}
      mode="dashboard"
      firstName={user.firstName}
    />
  );
}

export default function DashboardPage({
  params,
  searchParams,
}: DashboardPageProps) {
  return (
    <Suspense
      fallback={
        <div className="dashboard-loading" aria-busy="true">
          <p>Loading financial overview...</p>
        </div>
      }
    >
      <DashboardContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}