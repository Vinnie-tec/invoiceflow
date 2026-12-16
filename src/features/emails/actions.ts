"use server";

import { revalidatePath } from "next/cache";

import { prisma } from "@/lib/prisma";

import {
  requireWorkspace,
} from "@/features/organizations/queries";

import {
  invoiceTargetSchema,
} from "@/features/invoices/schemas";

import { getEmailConfig } from "./config";

type EmailActionResult = {
  status: "success" | "error" | "info";
  message: string;
};

export async function queueInvoiceEmail(
  slug: string,
  target: unknown,
): Promise<EmailActionResult> {
  const workspace = await requireWorkspace(
    slug,
    "invoices:send",
  );

  const parsed = invoiceTargetSchema.safeParse(target);

  if (!parsed.success) {
    return {
      status: "error",
      message: "Invalid invoice reference.",
    };
  }

  const { id, version } = parsed.data;
  const { organizationId, userId } = workspace;

  try {
    const config = getEmailConfig();

    if (!config) {
      return {
        status: "error",
        message: "Email delivery is currently disabled.",
      };
    }

    const result = await prisma.$transaction(
      async (tx): Promise<EmailActionResult> => {
        const invoice = await tx.invoice.findFirst({
          where: {
            id,
            organizationId,
            version,
            status: {
              in: ["ISSUED", "PARTIALLY_PAID"],
            },
          },
        });

        if (!invoice) {
          return {
            status: "error",
            message: "Invoice unavailable or changed. Refresh and try again.",
          };
        }

        const recipient = invoice.clientEmail.toLowerCase();

        if (recipient !== config.testRecipient) {
          return {
            status: "error",
            message: "Test emails can only be sent to your configured test address.",
          };
        }

        const created = await tx.emailDelivery.createMany({
          data: {
            organizationId,
            invoiceId: id,
            kind: "INVOICE",
            recipient,
            dedupeKey: `invoice:${id}`,
          },

          skipDuplicates: true,
        });

        if (created.count === 0) {
          return {
            status: "info",
            message: "An email delivery already exists for this invoice.",
          };
        }

        await tx.auditLog.create({
          data: {
            organizationId,
            actorUserId: userId,
            action: "INVOICE_EMAIL_QUEUED",
            entityType: "Invoice",
            entityId: id,

            metadata: {
              kind: "INVOICE",
            },
          },
        });

        return {
          status: "success",
          message: "Invoice email queued successfully.",
        };
      },
    );

    revalidatePath(
      `/dashboard/${workspace.organization.slug}/invoices/${id}`,
    );

    return result;
  } catch {
    return {
      status: "error",
      message: "Unable to queue invoice email.",
    };
  }
}

export async function setInvoiceReminders(
  slug: string,
  target: unknown,
  enabled: boolean,
): Promise<EmailActionResult> {
  const workspace = await requireWorkspace(
    slug,
    "invoices:send",
  );

  const parsed = invoiceTargetSchema.safeParse(target);

  if (
    !parsed.success ||
    typeof enabled !== "boolean"
  ) {
    return {
      status: "error",
      message: "Invalid reminder request.",
    };
  }

  const { id, version } = parsed.data;
  const { organizationId, userId } = workspace;

  try {
    const changed = await prisma.$transaction(
      async (tx) => {
        const updated = await tx.invoice.updateMany({
          where: {
            id,
            organizationId,
            version,
            remindersEnabled: !enabled,

            status: {
              in: ["ISSUED", "PARTIALLY_PAID"],
            },
          },

          data: {
            remindersEnabled: enabled,
            version: {
              increment: 1,
            },
          },
        });

        if (updated.count !== 1) {
          return false;
        }

        await tx.auditLog.create({
          data: {
            organizationId,
            actorUserId: userId,

            action: "INVOICE_REMINDERS_CHANGED",
            entityType: "Invoice",
            entityId: id,

            metadata: {
              before: {
                remindersEnabled: !enabled,
                version,
              },
              after: {
                remindersEnabled: enabled,
                version: version + 1,
              },
            },
          },
        });

        return true;
      },
    );

    if (!changed) {
      return {
        status: "error",
        message: "Invoice changed. Refresh and try again.",
      };
    }

    revalidatePath(
      `/dashboard/${workspace.organization.slug}/invoices/${id}`,
    );

    return {
      status: "success",

      message: enabled
        ? "Automatic payment reminders enabled."
        : "Automatic payment reminders disabled.",
    };
  } catch {
    return {
      status: "error",
      message: "Unable to update reminder settings.",
    };
  }
}