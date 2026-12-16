import "server-only";

import { notFound } from "next/navigation";
import { z } from "zod";

import type { Prisma } from "@/generated/prisma/client";

import { prisma } from "@/lib/prisma";
import { requireWorkspace } from "@/features/organizations/queries";

const PAGE_SIZE = 20;

export async function getInvoices(slug: string, search: string, page: number) {
  const workspace = await requireWorkspace(slug, "invoices:view");

  const term = search
    .trim()
    .slice(0, 100)
    .replace(/[\\%_]/g, "\\$&");

  const where: Prisma.InvoiceWhereInput = {
    organizationId: workspace.organizationId,

    ...(term
      ? {
          OR: [
            {
              number: {
                contains: term,
                mode: "insensitive",
              },
            },
            {
              clientName: {
                contains: term,
                mode: "insensitive",
              },
            },
            {
              clientCompanyName: {
                contains: term,
                mode: "insensitive",
              },
            },
          ],
        }
      : {}),
  };

  const requestedPage =
    Number.isSafeInteger(page) && page > 0 ? Math.min(page, 10000) : 1;

  const result = await prisma.$transaction(
    async (tx) => {
      const total = await tx.invoice.count({ where });

      const totalPages = Math.max(
        1,
        Math.min(10000, Math.ceil(total / PAGE_SIZE)),
      );

      const currentPage = Math.min(requestedPage, totalPages);

      const invoices = await tx.invoice.findMany({
        where,

        select: {
          id: true,
          number: true,
          clientName: true,
          clientCompanyName: true,
          currency: true,
          status: true,
          totalMinor: true,
          paidMinor: true,
          dueDate: true,
        },

        orderBy: [{ createdAt: "desc" }, { id: "desc" }],

        skip: (currentPage - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      });

      return {
        invoices,
        total,
        totalPages,
        currentPage,
      };
    },
    { isolationLevel: "RepeatableRead" },
  );

  return {
    ...result,
    workspace,
  };
}

export async function getInvoice(slug: string, invoiceId: string) {
  const workspace = await requireWorkspace(slug, "invoices:view");

  const validated = z.uuid().safeParse(invoiceId);

  if (!validated.success) {
    notFound();
  }

  const invoice = await prisma.invoice.findUnique({
    where: {
      organizationId_id: {
        organizationId: workspace.organizationId,
        id: validated.data,
      },
    },

    include: {
      items: {
        orderBy: {
          position: "asc",
        },
      },

      emailDeliveries: {
        select: {
          id: true,
          kind: true,
          status: true,
          createdAt: true,
          acceptedAt: true,
          attempts: true,
          lastError: true,
        },

        orderBy: [{ createdAt: "desc" }, { id: "desc" }],

        take: 20,
      },
    },
  });

  if (!invoice) {
    notFound();
  }

  return { workspace, invoice };
}

export async function getInvoiceClients(slug: string) {
  const workspace = await requireWorkspace(slug, "clients:view");

  return prisma.client.findMany({
    where: {
      organizationId: workspace.organizationId,
      status: "ACTIVE",
    },

    select: {
      id: true,
      name: true,
      email: true,
      companyName: true,
    },

    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
}
