import "server-only";

import { notFound } from "next/navigation";

import type { Prisma } from "@/generated/prisma/client";

import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth/current-user";

import { hasPermission, type Permission } from "@/lib/auth/permissions";

const membershipSelect = {
  role: true,

  organization: {
    select: {
      id: true,
      name: true,
      slug: true,
      defaultCurrency: true,
    },
  },
} satisfies Prisma.MembershipSelect;

export async function getMyMemberships() {
  const user = await requireUser();

  return prisma.membership.findMany({
    where: {
      userId: user.id,
    },

    select: membershipSelect,

    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
}

export async function requireWorkspace(
  slug: string,
  permission: Permission = "dashboard:view",
) {
  const user = await requireUser();

  if (
    typeof slug !== "string" ||
    slug.length < 3 ||
    slug.length > 50 ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
  ) {
    notFound();
  }
  const membership = await prisma.membership.findFirst({
    where: {
      userId: user.id,

      organization: {
        slug,
      },
    },

    select: membershipSelect,
  });

  if (!membership) {
    notFound();
  }

  if (!hasPermission(membership.role, permission)) {
    notFound();
  }

  return {
    organization: membership.organization,
    organizationId: membership.organization.id,
    userId: user.id,
    role: membership.role,
  };
}
