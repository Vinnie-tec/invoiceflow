import "server-only";

import { notFound } from "next/navigation";
import { z } from "zod";

import type { Prisma } from "@/generated/prisma/client";

import { prisma } from "@/lib/prisma";
import { requireWorkspace } from "@/features/organizations/queries";

import {
  CLIENTS_PER_PAGE,
  type ClientFilter,
} from "./types";

type ClientListOptions = {
  search: string;
  filter: ClientFilter;
  page: number;
};

export async function getClients(
  slug: string,
  options: ClientListOptions,
) {
  const workspace = await requireWorkspace(
    slug,
    "clients:view",
  );

  const { organizationId } = workspace;

  const search = options.search.trim().slice(0, 100);

  // Escape PostgreSQL LIKE wildcard characters.
  const searchTerm = search.replace(/[\\%_]/g, "\\$&");

  const where: Prisma.ClientWhereInput = {
    organizationId,

    ...(options.filter === "active"
      ? { status: "ACTIVE" }
      : options.filter === "archived"
        ? { status: "ARCHIVED" }
        : {}),

    ...(search
      ? {
          OR: [
            {
              name: {
                contains: searchTerm,
                mode: "insensitive",
              },
            },
            {
              email: {
                contains: searchTerm,
                mode: "insensitive",
              },
            },
            {
              companyName: {
                contains: searchTerm,
                mode: "insensitive",
              },
            },
          ],
        }
      : {}),
  };

  const page =
    Number.isSafeInteger(options.page) &&
    options.page > 0
      ? Math.min(options.page, 10000)
      : 1;

  const result = await prisma.$transaction(
    async (tx) => {
      const activeCount = await tx.client.count({
        where: {
          organizationId,
          status: "ACTIVE",
        },
      });

      const archivedCount = await tx.client.count({
        where: {
          organizationId,
          status: "ARCHIVED",
        },
      });

      const filteredCount = await tx.client.count({
        where,
      });

      const totalPages = Math.max(
        1,
        Math.min(
          10000,
          Math.ceil(filteredCount / CLIENTS_PER_PAGE),
        ),
      );

      const currentPage = Math.min(page, totalPages);

      const clients = await tx.client.findMany({
        where,

        select: {
          id: true,
          name: true,
          email: true,
          companyName: true,
          status: true,
          createdAt: true,
        },

        orderBy: [
          { createdAt: "desc" },
          { id: "desc" },
        ],

        skip: (currentPage - 1) * CLIENTS_PER_PAGE,
        take: CLIENTS_PER_PAGE,
      });

      return {
        clients,
        activeCount,
        archivedCount,
        totalCount: activeCount + archivedCount,
        filteredCount,
        currentPage,
        totalPages,
      };
    },
    {
      isolationLevel: "RepeatableRead",
    },
  );

  return {
    ...result,
    workspace,
  };
}

export async function getClient(
  slug: string,
  clientId: string,
) {
  const workspace = await requireWorkspace(
    slug,
    "clients:view",
  );

  const validatedId = z.uuid().safeParse(clientId);

  if (!validatedId.success) {
    notFound();
  }

  const client = await prisma.client.findUnique({
    where: {
      organizationId_id: {
        organizationId: workspace.organizationId,
        id: validatedId.data,
      },
    },

    select: {
      id: true,
      name: true,
      email: true,
      companyName: true,
      phone: true,
      address: true,
      city: true,
      state: true,
      country: true,
      postalCode: true,
      taxId: true,
      notes: true,
      status: true,
      version: true,
      createdAt: true,
      updatedAt: true,
      archivedAt: true,
    },
  });

  if (!client) {
    notFound();
  }

  return { workspace, client };
}