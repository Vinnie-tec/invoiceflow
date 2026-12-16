import "server-only";

import type { Prisma } from "@/generated/prisma/client";

import { prisma } from "@/lib/prisma";

import {
  requireWorkspace,
} from "@/features/organizations/queries";

import {
  resolveCurrency,
  getMonthWindow,
  buildMonthlySeries,
  summarizeAging,
  type AgingRow,
  type MonthlyRow,
} from "./calculations";

type CollectionTotals = {
  collectedMinor: string;
  allocatedMinor: string;
  unappliedMinor: string;
};

const invoiceSelect = {
  id: true,
  number: true,
  clientName: true,
  clientCompanyName: true,
  status: true,
  totalMinor: true,
  paidMinor: true,
  dueDate: true,
} satisfies Prisma.InvoiceSelect;

export type ReportInvoice = Prisma.InvoiceGetPayload<{
  select: typeof invoiceSelect;
}>;

export async function getFinancialReport(
  slug: string,
  requestedCurrency: unknown,
  permission: "dashboard:view" | "reports:view",
) {
  const workspace = await requireWorkspace(
    slug,
    permission,
  );

  const organizationId = workspace.organizationId;

  const currency = resolveCurrency(
    requestedCurrency,
    workspace.organization.defaultCurrency,
  );

  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const todayStart = new Date(`${today}T00:00:00.000Z`);

  const { start, end } = getMonthWindow(now);

  const scope = {
    organizationId,
    currency,
  };

  const result = await prisma.$transaction(
    async (tx) => {
      const agingRows = await tx.$queryRaw<AgingRow[]>`
        WITH receivables AS (
          SELECT
            "totalMinor" - "paidMinor" AS balance,
            ${today}::date - "dueDate" AS days_overdue
          FROM "Invoice"
          WHERE "organizationId" = ${organizationId}::uuid
            AND "currency" = ${currency}
            AND "status" IN ('ISSUED', 'PARTIALLY_PAID')
            AND "totalMinor" > "paidMinor"
        ),
        categorized AS (
          SELECT
            balance,
            CASE
              WHEN days_overdue <= 0 THEN 'current'
              WHEN days_overdue <= 30 THEN '1-30'
              WHEN days_overdue <= 60 THEN '31-60'
              ELSE '61-plus'
            END AS bucket
          FROM receivables
        )
        SELECT
          bucket,
          COUNT(*)::text AS count,
          SUM(balance)::text AS "amountMinor"
        FROM categorized
        GROUP BY bucket
      `;

      const collectionRows =
        await tx.$queryRaw<CollectionTotals[]>`
          SELECT
            COALESCE(SUM("amountMinor"), 0)::text
              AS "collectedMinor",
            COALESCE(SUM("allocatedMinor"), 0)::text
              AS "allocatedMinor",
            COALESCE(SUM("unappliedMinor"), 0)::text
              AS "unappliedMinor"
          FROM "Payment"
          WHERE "organizationId" = ${organizationId}::uuid
            AND "currency" = ${currency}
            AND "status" = 'SUCCEEDED'
        `;

      const monthlyRows =
        await tx.$queryRaw<MonthlyRow[]>`
          SELECT
            TO_CHAR("verifiedAt", 'YYYY-MM') AS month,
            SUM("amountMinor")::text AS "amountMinor"
          FROM "Payment"
          WHERE "organizationId" = ${organizationId}::uuid
            AND "currency" = ${currency}
            AND "status" = 'SUCCEEDED'
            AND "verifiedAt" >= ${start}::timestamp
            AND "verifiedAt" < ${end}::timestamp
          GROUP BY TO_CHAR("verifiedAt", 'YYYY-MM')
          ORDER BY month ASC
        `;

      const statusCounts = await tx.invoice.groupBy({
        by: ["status"],
        where: scope,
        _count: {
          _all: true,
        },
      });

      const recentInvoices = await tx.invoice.findMany({
        where: scope,
        select: invoiceSelect,

        orderBy: [
          { createdAt: "desc" },
          { id: "desc" },
        ],

        take: 5,
      });

      const overdueInvoices = await tx.invoice.findMany({
        where: {
          ...scope,

          status: {
            in: ["ISSUED", "PARTIALLY_PAID"],
          },

          dueDate: {
            lt: todayStart,
          },

          paidMinor: {
            lt: tx.invoice.fields.totalMinor,
          },
        },

        select: invoiceSelect,

        orderBy: [
          { dueDate: "asc" },
          { id: "asc" },
        ],

        take: 20,
      });

      return {
        agingRows,
        collectionRows,
        monthlyRows,
        statusCounts,
        recentInvoices,
        overdueInvoices,
      };
    },

    {
      isolationLevel: "RepeatableRead",
      timeout: 10000,
    },
  );

  const aging = summarizeAging(result.agingRows);
  const collections = result.collectionRows[0];

  return {
    workspace,
    currency,
    today,

    collectedMinor: BigInt(
      collections?.collectedMinor ?? "0",
    ),

    allocatedMinor: BigInt(
      collections?.allocatedMinor ?? "0",
    ),

    unappliedMinor: BigInt(
      collections?.unappliedMinor ?? "0",
    ),

    ...aging,

    monthly: buildMonthlySeries(
      result.monthlyRows,
      now,
    ),

    statusCounts: result.statusCounts,
    recentInvoices: result.recentInvoices,
    overdueInvoices: result.overdueInvoices,
  };
}