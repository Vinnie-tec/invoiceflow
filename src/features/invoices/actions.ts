"use server";

import { revalidatePath } from "next/cache";

import type { Prisma } from "@/generated/prisma/client";

import { prisma } from "@/lib/prisma";
import { requireWorkspace } from "@/features/organizations/queries";

import {
  invoiceDraftSchema,
  invoiceTargetSchema,
} from "./schemas";

import { calculateInvoice } from "./money";

import type { InvoiceActionState } from "./types";

class InvoiceRuleError extends Error {}

type InvoiceWithItems = Prisma.InvoiceGetPayload<{
  include: { items: true };
}>;

function auditSnapshot(
  invoice: InvoiceWithItems,
): Prisma.InputJsonObject {
  return {
    number: invoice.number,
    status: invoice.status,
    version: invoice.version,
    currency: invoice.currency,
    clientId: invoice.clientId,
    sellerName: invoice.sellerName,
    clientName: invoice.clientName,
    clientEmail: invoice.clientEmail,
    clientCompanyName: invoice.clientCompanyName,
    clientBillingAddress: invoice.clientBillingAddress,
    clientTaxId: invoice.clientTaxId,
    subtotalMinor: invoice.subtotalMinor.toString(),
    discountMinor: invoice.discountMinor.toString(),
    taxRateBps: invoice.taxRateBps,
    taxMinor: invoice.taxMinor.toString(),
    totalMinor: invoice.totalMinor.toString(),
    paidMinor: invoice.paidMinor.toString(),
    dueDate: invoice.dueDate.toISOString(),
    issuedAt: invoice.issuedAt?.toISOString() ?? null,
    notes: invoice.notes,

    items: invoice.items.map((item) => ({
      description: item.description,
      quantity: item.quantity,
      position: item.position,
      unitPriceMinor: item.unitPriceMinor.toString(),
      amountMinor: item.amountMinor.toString(),
    })),
  };
}

async function readInvoice(
  tx: Prisma.TransactionClient,
  organizationId: string,
  id: string,
) {
  return tx.invoice.findUnique({
    where: {
      organizationId_id: {
        organizationId,
        id,
      },
    },
    include: {
      items: {
        orderBy: { position: "asc" },
      },
    },
  });
}

export async function saveDraft(
  slug: string,
  target: unknown,
  payload: unknown,
): Promise<InvoiceActionState> {
  const workspace = await requireWorkspace(
    slug,
    target === null
      ? "invoices:create"
      : "invoices:update",
  );

  const validatedTarget =
    invoiceTargetSchema.nullable().safeParse(target);

  const validated = invoiceDraftSchema.safeParse(payload);

  if (!validatedTarget.success) {
    return {
      status: "error",
      message: "Invalid invoice reference.",
    };
  }

  if (!validated.success) {
    return {
      status: "error",
      message:
        validated.error.issues[0]?.message ??
        "Check your invoice information.",
    };
  }

  const input = validated.data;
  const currentTarget = validatedTarget.data;

  let calculation: ReturnType<typeof calculateInvoice>;

  try {
    calculation = calculateInvoice(input);
  } catch (error) {
    return {
      status: "error",
      message:
        error instanceof Error
          ? error.message
          : "Invalid invoice amounts.",
    };
  }

  const { organizationId, userId } = workspace;

  let savedId: string;

  try {
    savedId = await prisma.$transaction(async (tx) => {
      const client = await tx.client.findFirst({
        where: {
          id: input.clientId,
          organizationId,
          status: "ACTIVE",
        },
      });

      if (!client) {
        throw new InvoiceRuleError(
          "Select an active client from your workspace.",
        );
      }

      const data = {
        clientId: client.id,
        sellerName: workspace.organization.name,
        clientName: client.name,
        clientEmail: client.email,
        clientCompanyName: client.companyName,
        clientTaxId: client.taxId,

        clientBillingAddress:
          [
            client.address,
            client.city,
            client.state,
            client.country,
            client.postalCode,
          ]
            .filter(Boolean)
            .join(", ") || null,

        currency: input.currency,
        dueDate: new Date(`${input.dueDate}T00:00:00.000Z`),
        notes: input.notes || null,

        subtotalMinor: calculation.subtotalMinor,
        discountMinor: calculation.discountMinor,
        taxRateBps: calculation.taxRateBps,
        taxMinor: calculation.taxMinor,
        totalMinor: calculation.totalMinor,
      };

      let previous: InvoiceWithItems | null = null;
      let invoiceId: string;

      if (currentTarget) {
        previous = await readInvoice(
          tx,
          organizationId,
          currentTarget.id,
        );

        if (
          !previous ||
          previous.status !== "DRAFT" ||
          previous.version !== currentTarget.version
        ) {
          throw new InvoiceRuleError(
            "This invoice is unavailable or has changed. Reload the latest version.",
          );
        }

        const updated = await tx.invoice.updateMany({
          where: {
            id: currentTarget.id,
            organizationId,
            status: "DRAFT",
            version: currentTarget.version,
          },

          data: {
            ...data,
            version: { increment: 1 },
          },
        });

        if (updated.count !== 1) {
          throw new InvoiceRuleError(
            "Invoice changed. Reload before saving.",
          );
        }

        invoiceId = previous.id;

        await tx.invoiceItem.deleteMany({
          where: {
            invoiceId,
            organizationId,
          },
        });
      } else {
        const created = await tx.invoice.create({
          data: {
            ...data,
            organizationId,
          },
          select: { id: true },
        });

        invoiceId = created.id;
      }

      await tx.invoiceItem.createMany({
        data: calculation.items.map((item) => ({
          ...item,
          organizationId,
          invoiceId,
        })),
      });

      const saved = await readInvoice(
        tx,
        organizationId,
        invoiceId,
      );

      if (!saved) {
        throw new Error("Unable to retrieve saved invoice.");
      }

      await tx.auditLog.create({
        data: {
          organizationId,
          actorUserId: userId,
          action: previous
            ? "INVOICE_UPDATED"
            : "INVOICE_CREATED",
          entityType: "Invoice",
          entityId: invoiceId,

          metadata: {
            before: previous
              ? auditSnapshot(previous)
              : null,
            after: auditSnapshot(saved),
          },
        },
      });

      return invoiceId;
    });
  } catch (error) {
    if (error instanceof InvoiceRuleError) {
      return {
        status: "error",
        message: error.message,
      };
    }

    console.error("Invoice save failed:", error);

    return {
      status: "error",
      message: "Unable to save invoice. Please try again.",
    };
  }

  const basePath = `/dashboard/${workspace.organization.slug}/invoices`;

  revalidatePath(basePath);
  revalidatePath(`${basePath}/${savedId}`);

  return {
    status: "success",
    message: currentTarget
      ? "Invoice updated successfully."
      : "Invoice draft created successfully.",
    id: savedId,
  };
}

export async function issueInvoice(
  slug: string,
  target: unknown,
): Promise<InvoiceActionState> {
  const workspace = await requireWorkspace(
    slug,
    "invoices:send",
  );

  const validated = invoiceTargetSchema.safeParse(target);

  if (!validated.success) {
    return {
      status: "error",
      message: "Invalid invoice reference.",
    };
  }

  const { organizationId, userId } = workspace;
  const { id, version } = validated.data;

  let invoiceNumber: string;

  try {
    invoiceNumber = await prisma.$transaction(async (tx) => {
      const invoice = await readInvoice(
        tx,
        organizationId,
        id,
      );

      if (
        !invoice ||
        invoice.status !== "DRAFT" ||
        invoice.version !== version
      ) {
        throw new InvoiceRuleError(
          "Invoice is unavailable or has already changed.",
        );
      }

      if (invoice.totalMinor <= BigInt(0)) {
        throw new InvoiceRuleError(
          "Invoice total must be greater than zero.",
        );
      }

      const now = new Date();

      if (
        invoice.dueDate.toISOString().slice(0, 10) <
        now.toISOString().slice(0, 10)
      ) {
        throw new InvoiceRuleError(
          "Payment due date cannot be in the past.",
        );
      }

      const client = await tx.client.findFirst({
        where: {
          id: invoice.clientId,
          organizationId,
          status: "ACTIVE",
        },
        select: { id: true },
      });

      if (!client) {
        throw new InvoiceRuleError(
          "Restore the client or select another active client before issuing.",
        );
      }

      const organization = await tx.organization.update({
        where: {
          id: organizationId,
        },
        data: {
          nextInvoiceNumber: {
            increment: 1,
          },
        },
        select: {
          nextInvoiceNumber: true,
        },
      });

      const sequence = organization.nextInvoiceNumber - 1;

      const number = `INV-${String(sequence).padStart(5, "0")}`;

      const updated = await tx.invoice.updateMany({
        where: {
          id,
          organizationId,
          status: "DRAFT",
          version,
        },

        data: {
          number,
          status: "ISSUED",
          issuedAt: now,
          version: { increment: 1 },
        },
      });

      if (updated.count !== 1) {
        throw new InvoiceRuleError(
          "Invoice changed before it could be issued.",
        );
      }

      const issued = await readInvoice(tx, organizationId, id);

      if (!issued) {
        throw new Error("Unable to retrieve issued invoice.");
      }

      await tx.auditLog.create({
        data: {
          organizationId,
          actorUserId: userId,
          action: "INVOICE_ISSUED",
          entityType: "Invoice",
          entityId: id,

          metadata: {
            before: auditSnapshot(invoice),
            after: auditSnapshot(issued),
          },
        },
      });

      return number;
    });
  } catch (error) {
    if (error instanceof InvoiceRuleError) {
      return {
        status: "error",
        message: error.message,
      };
    }

    console.error("Invoice issue failed:", error);

    return {
      status: "error",
      message: "Unable to issue invoice. Please try again.",
    };
  }

  const basePath = `/dashboard/${workspace.organization.slug}/invoices`;

  revalidatePath(basePath);
  revalidatePath(`${basePath}/${id}`);

  return {
    status: "success",
    message: `${invoiceNumber} issued successfully.`,
    id,
  };
}