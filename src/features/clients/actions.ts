"use server";

import { revalidatePath } from "next/cache";

import { prisma } from "@/lib/prisma";
import { requireWorkspace } from "@/features/organizations/queries";

import {
  clientSchema,
  clientTargetSchema,
  clientStatusSchema,
} from "./schemas";

import type { ClientActionState } from "./types";

export async function saveClient(
  slug: string,
  target: { id: string; version: number } | null,
  formData: FormData,
): Promise<ClientActionState> {
  const workspace = await requireWorkspace(
    slug,
    "clients:manage",
  );

  if (!(formData instanceof FormData)) {
    return {
      status: "error",
      message: "Invalid form submission.",
    };
  }

  const validated = clientSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    companyName: formData.get("companyName") ?? "",
    phone: formData.get("phone") ?? "",
    address: formData.get("address") ?? "",
    city: formData.get("city") ?? "",
    state: formData.get("state") ?? "",
    country: formData.get("country") ?? "",
    postalCode: formData.get("postalCode") ?? "",
    taxId: formData.get("taxId") ?? "",
    notes: formData.get("notes") ?? "",
  });

  if (!validated.success) {
    return {
      status: "error",
      message:
        validated.error.issues[0]?.message ??
        "Check your client information.",
    };
  }

  const { organizationId, userId } = workspace;

  const data = validated.data;

  const basePath = `/dashboard/${workspace.organization.slug}/clients`;

  if (target === null) {
    try {
      await prisma.$transaction(async (tx) => {
        const client = await tx.client.create({
          data: {
            ...data,
            organizationId,
          },

          select: {
            id: true,
          },
        });

        await tx.auditLog.create({
          data: {
            organizationId,
            actorUserId: userId,
            action: "CLIENT_CREATED",
            entityType: "Client",
            entityId: client.id,
            metadata: {
              version: 1,
            },
          },
        });
      });
    } catch (error) {
      console.error("Client creation failed:", error);

      return {
        status: "error",
        message: "Unable to create client. Try again.",
      };
    }

    revalidatePath(basePath);

    return {
      status: "success",
      message: "Client created successfully.",
    };
  }

  const validatedTarget =
    clientTargetSchema.safeParse(target);

  if (!validatedTarget.success) {
    return {
      status: "error",
      message: "Invalid client reference.",
    };
  }

  const { id, version } = validatedTarget.data;

  try {
    const updated = await prisma.$transaction(
      async (tx) => {
        const result = await tx.client.updateMany({
          where: {
            id,
            organizationId,
            version,
            status: "ACTIVE",
          },

          data: {
            ...data,
            version: {
              increment: 1,
            },
          },
        });

        if (result.count !== 1) {
          return false;
        }

        await tx.auditLog.create({
          data: {
            organizationId,
            actorUserId: userId,
            action: "CLIENT_UPDATED",
            entityType: "Client",
            entityId: id,
            metadata: {
              previousVersion: version,
              newVersion: version + 1,
            },
          },
        });

        return true;
      },
    );

    if (!updated) {
      return {
        status: "error",
        message:
          "Client unavailable or changed. Refresh and try again.",
      };
    }
  } catch (error) {
    console.error("Client update failed:", error);

    return {
      status: "error",
      message: "Unable to update client. Try again.",
    };
  }

  revalidatePath(basePath);
  revalidatePath(`${basePath}/${id}`);

  return {
    status: "success",
    message: "Client updated successfully.",
  };
}

export async function setClientArchived(
  slug: string,
  clientId: string,
  version: number,
  archived: boolean,
): Promise<ClientActionState> {
  const workspace = await requireWorkspace(
    slug,
    "clients:manage",
  );

  const validated = clientStatusSchema.safeParse({
    id: clientId,
    version,
    archived,
  });

  if (!validated.success) {
    return {
      status: "error",
      message: "Invalid client reference.",
    };
  }

  const { organizationId, userId } = workspace;

  const input = validated.data;

  const nextStatus = input.archived
    ? "ARCHIVED"
    : "ACTIVE";

  const expectedStatus = input.archived
    ? "ACTIVE"
    : "ARCHIVED";

  try {
    const updated = await prisma.$transaction(
      async (tx) => {
        const result = await tx.client.updateMany({
          where: {
            id: input.id,
            organizationId,
            version: input.version,
            status: expectedStatus,
          },

          data: {
            status: nextStatus,
            archivedAt: input.archived
              ? new Date()
              : null,

            version: {
              increment: 1,
            },
          },
        });

        if (result.count !== 1) {
          return false;
        }

        await tx.auditLog.create({
          data: {
            organizationId,
            actorUserId: userId,

            action: input.archived
              ? "CLIENT_ARCHIVED"
              : "CLIENT_RESTORED",

            entityType: "Client",
            entityId: input.id,

            metadata: {
              previousStatus: expectedStatus,
              newStatus: nextStatus,
              previousVersion: input.version,
              newVersion: input.version + 1,
            },
          },
        });

        return true;
      },
    );

    if (!updated) {
      return {
        status: "error",
        message:
          "Client unavailable or changed. Refresh and try again.",
      };
    }
  } catch (error) {
    console.error("Client status update failed:", error);

    return {
      status: "error",
      message: "Unable to update client status.",
    };
  }

  const basePath =
    `/dashboard/${workspace.organization.slug}/clients`;

  revalidatePath(basePath);
  revalidatePath(`${basePath}/${input.id}`);

  return {
    status: "success",
    message: input.archived
      ? "Client archived successfully."
      : "Client restored successfully.",
  };
}