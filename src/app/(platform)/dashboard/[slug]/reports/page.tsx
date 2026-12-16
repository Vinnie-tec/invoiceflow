import { Suspense } from "react";
import type { Metadata } from "next";

import {
  getFinancialReport,
} from "@/features/reports/queries";

import {
  FinancialOverview,
} from "@/features/reports/components/financial-overview";

export const metadata: Metadata = {
  title: "Financial reports",
};

type ReportsPageProps = {
  params: Promise<{
    slug: string;
  }>;

  searchParams: Promise<{
    currency?: string | string[];
  }>;
};

async function ReportsContent({
  params,
  searchParams,
}: ReportsPageProps) {
  const { slug } = await params;
  const query = await searchParams;

  const data = await getFinancialReport(
    slug,
    query.currency,
    "reports:view",
  );

  return (
    <FinancialOverview
      data={data}
      mode="reports"
    />
  );
}

export default function ReportsPage(props: ReportsPageProps) {
  return (
    <Suspense
      fallback={
        <div className="page-loading" role="status">
          Loading financial reports...
        </div>
      }
    >
      <ReportsContent {...props} />
    </Suspense>
  );
}