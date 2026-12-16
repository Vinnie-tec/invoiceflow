import "server-only";

import { notFound } from "next/navigation";

import { prisma } from "@/lib/prisma";

import {
  requireWorkspace,
} from "@/features/organizations/queries";

export async function getWorkspaceSettings(slug: string) {
  const workspace = await requireWorkspace(
    slug,
    "organization:manage",
  );

  const organization = await prisma.organization.findUnique({
    where: {
      id: workspace.organizationId,
    },

    select: {
      id: true,
      name: true,
      slug: true,
      version: true,
      defaultCurrency: true,
      paystackSubaccountCode: true,
      onlinePaymentsEnabled: true,

      memberships: {
        select: {
          id: true,
          role: true,
          version: true,
          createdAt: true,

          user: {
            select: {
              id: true,
              email: true,
              firstName: true,
              lastName: true,
            },
          },
        },

        orderBy: [
          { role: "asc" },
          { createdAt: "asc" },
        ],
      },

      invitations: {
        where: {
          status: "PENDING",
        },

        select: {
          id: true,
          email: true,
          role: true,
          expiresAt: true,
        },

        orderBy: {
          updatedAt: "desc",
        },
      },
    },
  });

  if (!organization) {
    notFound();
  }

  return {
    workspace,
    organization,
  };
}

export async function getAuditLogs(
  slug: string,
  requestedPage: number,
) {
  const workspace = await requireWorkspace(
    slug,
    "audit:view",
  );

  const page =
    Number.isSafeInteger(requestedPage) &&
    requestedPage > 0
      ? Math.min(requestedPage, 10000)
      : 1;

  const pageSize = 25;

  const rows = await prisma.auditLog.findMany({
    where: {
      organizationId: workspace.organizationId,
    },

    select: {
      id: true,
      action: true,
      entityType: true,
      entityId: true,
      metadata: true,
      createdAt: true,

      actor: {
        select: {
          firstName: true,
          lastName: true,
          email: true,
        },
      },
    },

    orderBy: [
      { createdAt: "desc" },
      { id: "desc" },
    ],

    skip: (page - 1) * pageSize,
    take: pageSize + 1,
  });

  return {
    logs: rows.slice(0, pageSize),
    page,
    hasNextPage:
      page < 10000 && rows.length > pageSize,
  };
}