"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";

import { runSerializable } from "@/lib/db/serializable";

import {
  requireWorkspace,
} from "@/features/organizations/queries";

import { hasPermission } from "@/lib/auth/permissions";

import { invoiceTargetSchema } from "./schemas";

import {
  AdminRuleError,
  type AdminResult,
} from "@/features/administration/types";

export async function voidInvoice(
  slug: string,
  target: unknown,
  formData: FormData,
): Promise<AdminResult> {
  const workspace = await requireWorkspace(
    slug,
    "invoices:void",
  );

  const parsed = invoiceTargetSchema.safeParse(target);

  const reason = z.string()
    .trim()
    .min(5)
    .max(500)
    .safeParse(formData.get("reason"));

  if (!parsed.success || !reason.success) {
    return {
      status: "error",
      message: "Enter a cancellation reason of 5–500 characters.",
    };
  }

  const { id, version } = parsed.data;

  try {
    await runSerializable(async (tx) => {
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
        !hasPermission(membership.role, "invoices:void")
      ) {
        throw new AdminRuleError(
          "You cannot void this invoice.",
        );
      }

      const paymentCount = await tx.payment.count({
        where: {
          organizationId: workspace.organizationId,
          invoiceId: id,
        },
      });

      if (paymentCount > 0) {
        throw new AdminRuleError(
          "Invoices with payment attempts cannot currently be voided.",
        );
      }

      const voidedAt = new Date();

      const updated = await tx.invoice.updateMany({
        where: {
          id,
          organizationId: workspace.organizationId,
          version,
          status: "ISSUED",
          paidMinor: BigInt(0),
        },

        data: {
          status: "VOID",
          voidedAt,
          voidReason: reason.data,

          remindersEnabled: false,

          paymentTokenHash: null,
          paymentTokenExpiresAt: null,

          version: {
            increment: 1,
          },
        },
      });

      if (updated.count !== 1) {
        throw new AdminRuleError(
          "This invoice cannot be voided or has changed.",
        );
      }

      await tx.auditLog.create({
        data: {
          organizationId: workspace.organizationId,
          actorUserId: workspace.userId,

          action: "INVOICE_VOIDED",
          entityType: "Invoice",
          entityId: id,

          metadata: {
            previousStatus: "ISSUED",
            newStatus: "VOID",
            reason: reason.data,
            voidedAt: voidedAt.toISOString(),
            previousVersion: version,
            newVersion: version + 1,
          },
        },
      });
    });

    const basePath =
      `/dashboard/${workspace.organization.slug}`;

    revalidatePath(basePath, "layout");

    return {
      status: "success",
      message: "Invoice voided successfully.",
    };
  } catch (error) {
    return {
      status: "error",

      message:
        error instanceof AdminRuleError
          ? error.message
          : "Unable to void this invoice.",
    };
  }
}