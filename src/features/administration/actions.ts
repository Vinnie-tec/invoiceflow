"use server";

import { randomBytes, createHash } from "node:crypto";

import { z } from "zod";
import { revalidatePath } from "next/cache";

import type { Prisma } from "@/generated/prisma/client";

import { runSerializable } from "@/lib/db/serializable";

import {
  requireWorkspace,
} from "@/features/organizations/queries";

import {
  hasPermission,
  type Permission,
} from "@/lib/auth/permissions";

import {
  CURRENCIES,
} from "@/features/organizations/types";

import { getAppUrl } from "@/features/payments/tokens";

import {
  AdminRuleError,
  type AdminResult,
} from "./types";

type Workspace = Awaited<
  ReturnType<typeof requireWorkspace>
>;

const versionSchema = z.int()
  .min(1)
  .max(2147483646);

async function adminMutation(
  slug: string,
  permission: Permission,
  operation: (
    tx: Prisma.TransactionClient,
    workspace: Workspace,
  ) => Promise<AdminResult>,
): Promise<AdminResult> {
  const workspace = await requireWorkspace(
    slug,
    permission,
  );

  try {
    const result = await runSerializable(async (tx) => {
      const membership = await tx.membership.findUnique({
        where: {
          userId_organizationId: {
            userId: workspace.userId,
            organizationId: workspace.organizationId,
          },
        },

        select: {
          role: true,
        },
      });

      if (
        !membership ||
        !hasPermission(membership.role, permission)
      ) {
        throw new AdminRuleError(
          "You no longer have permission to perform this operation.",
        );
      }

      return operation(tx, workspace);
    });

    if (result.status === "success") {
      revalidatePath(
        `/dashboard/${workspace.organization.slug}`,
        "layout",
      );
    }

    return result;
  } catch (error) {
    if (error instanceof AdminRuleError) {
      return {
        status: "error",
        message: error.message,
      };
    }

    console.error("Administration operation failed.");

    return {
      status: "error",
      message: "Unable to complete the request.",
    };
  }
}

const settingsSchema = z.object({
  name: z.string().trim().min(2).max(80),
  defaultCurrency: z.enum(CURRENCIES),
  version: versionSchema,
});

export async function updateOrganization(
  slug: string,
  formData: FormData,
): Promise<AdminResult> {
  return adminMutation(
    slug,
    "organization:manage",

    async (tx, workspace) => {
      const parsed = settingsSchema.safeParse({
        name: formData.get("name"),
        defaultCurrency: formData.get("defaultCurrency"),
        version: Number(formData.get("version")),
      });

      if (!parsed.success) {
        throw new AdminRuleError("Invalid organization settings.");
      }

      const organization = await tx.organization.findUnique({
        where: {
          id: workspace.organizationId,
        },
      });

      if (
        !organization ||
        organization.version !== parsed.data.version
      ) {
        throw new AdminRuleError(
          "Settings changed. Refresh and try again.",
        );
      }

      const updated = await tx.organization.updateMany({
        where: {
          id: organization.id,
          version: parsed.data.version,
        },

        data: {
          name: parsed.data.name,
          defaultCurrency: parsed.data.defaultCurrency,

          version: {
            increment: 1,
          },
        },
      });

      if (updated.count !== 1) {
        throw new AdminRuleError("Organization settings changed.");
      }

      await tx.auditLog.create({
        data: {
          organizationId: organization.id,
          actorUserId: workspace.userId,

          action: "ORGANIZATION_UPDATED",
          entityType: "Organization",
          entityId: organization.id,

          metadata: {
            before: {
              name: organization.name,
              defaultCurrency: organization.defaultCurrency,
            },

            after: {
              name: parsed.data.name,
              defaultCurrency: parsed.data.defaultCurrency,
            },
          },
        },
      });

      return {
        status: "success",
        message: "Organization settings updated.",
      };
    },
  );
}

const paymentSettingsSchema = z.object({
  mode: z.enum(["enabled", "disabled"]),
  version: versionSchema,
});

export async function updatePaymentSettings(
  slug: string,
  formData: FormData,
): Promise<AdminResult> {
  return adminMutation(
    slug,
    "payment-settings:manage",

    async (tx, workspace) => {
      const parsed = paymentSettingsSchema.safeParse({
        mode: formData.get("mode"),
        version: Number(formData.get("version")),
      });

      if (!parsed.success) {
        throw new AdminRuleError("Invalid payment settings.");
      }

      const organization = await tx.organization.findUnique({
        where: {
          id: workspace.organizationId,
        },
      });

      if (
        !organization ||
        organization.version !== parsed.data.version
      ) {
        throw new AdminRuleError(
          "Settings changed. Refresh and try again.",
        );
      }

      const enabled = parsed.data.mode === "enabled";

      if (enabled && !organization.paystackSubaccountCode) {
        throw new AdminRuleError(
          "A verified settlement account must be configured first.",
        );
      }

      const updated = await tx.organization.updateMany({
        where: {
          id: organization.id,
          version: parsed.data.version,
        },

        data: {
          onlinePaymentsEnabled: enabled,

          version: {
            increment: 1,
          },
        },
      });

      if (updated.count !== 1) {
        throw new AdminRuleError("Payment settings changed.");
      }

      await tx.auditLog.create({
        data: {
          organizationId: organization.id,
          actorUserId: workspace.userId,

          action: "PAYMENT_SETTINGS_UPDATED",
          entityType: "Organization",
          entityId: organization.id,

          metadata: {
            before: organization.onlinePaymentsEnabled,
            after: enabled,
          },
        },
      });

      return {
        status: "success",
        message: enabled
          ? "Online payments enabled."
          : "Online payments disabled.",
      };
    },
  );
}

const inviteSchema = z.object({
  email: z.string()
    .trim()
    .max(254)
    .pipe(z.email())
    .transform((value) => value.toLowerCase()),

  role: z.enum(["ACCOUNTANT", "VIEWER"]),
});

export async function inviteMember(
  slug: string,
  formData: FormData,
): Promise<AdminResult> {
  return adminMutation(
    slug,
    "members:manage",

    async (tx, workspace) => {
      const parsed = inviteSchema.safeParse({
        email: formData.get("email"),
        role: formData.get("role"),
      });

      if (!parsed.success) {
        throw new AdminRuleError("Enter a valid email and role.");
      }

      const { email, role } = parsed.data;

      const existingMember = await tx.membership.findFirst({
        where: {
          organizationId: workspace.organizationId,

          user: {
            email: {
              equals: email,
              mode: "insensitive",
            },
          },
        },

        select: { id: true },
      });

      if (existingMember) {
        throw new AdminRuleError(
          "This email already belongs to a workspace member.",
        );
      }

      const token = randomBytes(32).toString("hex");

      const tokenHash = createHash("sha256")
        .update(token)
        .digest("hex");

      const expiresAt = new Date(
        Date.now() + 7 * 24 * 60 * 60 * 1000,
      );

      const inviteUrl = `${getAppUrl()}/join/${token}`;

      const invitation = await tx.organizationInvitation.upsert({
        where: {
          organizationId_email: {
            organizationId: workspace.organizationId,
            email,
          },
        },

        create: {
          organizationId: workspace.organizationId,
          email,
          role,
          tokenHash,
          expiresAt,
        },

        update: {
          role,
          tokenHash,
          expiresAt,
          status: "PENDING",
          acceptedAt: null,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId: workspace.organizationId,
          actorUserId: workspace.userId,

          action: "MEMBER_INVITED",
          entityType: "OrganizationInvitation",
          entityId: invitation.id,

          metadata: {
            email,
            role,
            expiresAt: expiresAt.toISOString(),
          },
        },
      });

      return {
        status: "success",
        message: "Invitation created. Share the link securely.",
        inviteUrl,
      };
    },
  );
}

const memberSchema = z.object({
  id: z.uuid(),
  version: versionSchema,
  operation: z.enum(["ACCOUNTANT", "VIEWER", "REMOVE"]),
});

export async function manageMember(
  slug: string,
  formData: FormData,
): Promise<AdminResult> {
  return adminMutation(
    slug,
    "members:manage",

    async (tx, workspace) => {
      const parsed = memberSchema.safeParse({
        id: formData.get("membershipId"),
        version: Number(formData.get("version")),
        operation: formData.get("operation"),
      });

      if (!parsed.success) {
        throw new AdminRuleError("Invalid member information.");
      }

      const { id, version, operation } = parsed.data;

      const member = await tx.membership.findFirst({
        where: {
          id,
          organizationId: workspace.organizationId,
          version,
        },
      });

      if (
        !member ||
        member.role === "OWNER" ||
        member.userId === workspace.userId
      ) {
        throw new AdminRuleError(
          "This membership cannot be modified.",
        );
      }

      if (operation === member.role) {
        return {
          status: "success",
          message: "No role changes were needed.",
        };
      }

      const where = {
        id: member.id,
        organizationId: workspace.organizationId,
        version,
      };

      const result =
        operation === "REMOVE"
          ? await tx.membership.deleteMany({ where })
          : await tx.membership.updateMany({
              where,

              data: {
                role: operation,
                version: { increment: 1 },
              },
            });

      if (result.count !== 1) {
        throw new AdminRuleError(
          "Membership changed. Refresh and try again.",
        );
      }

      await tx.auditLog.create({
        data: {
          organizationId: workspace.organizationId,
          actorUserId: workspace.userId,

          action:
            operation === "REMOVE"
              ? "MEMBER_REMOVED"
              : "MEMBER_ROLE_UPDATED",

          entityType: "Membership",
          entityId: member.id,

          metadata: {
            userId: member.userId,
            previousRole: member.role,
            newRole: operation === "REMOVE"
              ? null
              : operation,
          },
        },
      });

      return {
        status: "success",

        message:
          operation === "REMOVE"
            ? "Member removed from the workspace."
            : "Member permissions updated.",
      };
    },
  );
}

export async function revokeInvitation(
  slug: string,
  formData: FormData,
): Promise<AdminResult> {
  return adminMutation(
    slug,
    "members:manage",

    async (tx, workspace) => {
      const parsed = z.uuid().safeParse(
        formData.get("invitationId"),
      );

      if (!parsed.success) {
        throw new AdminRuleError("Invalid invitation.");
      }

      const updated = await tx.organizationInvitation.updateMany({
        where: {
          id: parsed.data,
          organizationId: workspace.organizationId,
          status: "PENDING",
        },

        data: {
          status: "REVOKED",
        },
      });

      if (updated.count !== 1) {
        throw new AdminRuleError("Invitation unavailable.");
      }

      await tx.auditLog.create({
        data: {
          organizationId: workspace.organizationId,
          actorUserId: workspace.userId,
          action: "INVITATION_REVOKED",
          entityType: "OrganizationInvitation",
          entityId: parsed.data,
        },
      });

      return {
        status: "success",
        message: "Invitation revoked.",
      };
    },
  );
}