import "server-only";

import { notFound } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { requireWorkspace } from "@/features/organizations/queries";

import { isValidPaymentToken } from "./tokens";
import { publicInvoiceTokenWhere } from "./public-access";
import { PAYSTACK_MIN_NGN_MINOR } from "./providers/paystack";

export async function getPublicInvoice(token: string) {
  if (!isValidPaymentToken(token)) {
    notFound();
  }

  const invoice = await prisma.invoice.findFirst({
    where: {
      ...publicInvoiceTokenWhere(token),

      status: {
        in: ["ISSUED", "PARTIALLY_PAID", "PAID"],
      },
    },

    select: {
      number: true,
      sellerName: true,
      currency: true,
      status: true,
      dueDate: true,
      totalMinor: true,
      paidMinor: true,

      organization: {
        select: {
          paystackSubaccountCode: true,
          onlinePaymentsEnabled: true,
        },
      },
    },
  });

  if (!invoice) {
    notFound();
  }

  const balanceMinor = invoice.totalMinor - invoice.paidMinor;

const canPay =
  invoice.organization.onlinePaymentsEnabled &&
  invoice.currency === "NGN" &&
  Boolean(invoice.organization.paystackSubaccountCode) &&
  balanceMinor >= PAYSTACK_MIN_NGN_MINOR &&
  invoice.status !== "PAID";

  return {
    number: invoice.number,
    sellerName: invoice.sellerName,
    currency: invoice.currency,
    status: invoice.status,
    dueDate: invoice.dueDate,
    totalMinor: invoice.totalMinor,
    paidMinor: invoice.paidMinor,
    balanceMinor,
    canPay,
  };
}

export async function getWorkspacePayments(slug: string) {
  const workspace = await requireWorkspace(slug, "payments:view");

  const payments = await prisma.payment.findMany({
    where: {
      organizationId: workspace.organizationId,
    },

    select: {
      id: true,
      reference: true,
      status: true,
      provider: true,
      currency: true,
      amountMinor: true,
      allocatedMinor: true,
      unappliedMinor: true,
      createdAt: true,
      verifiedAt: true,

      invoice: {
        select: {
          id: true,
          number: true,
          clientName: true,
        },
      },
    },

    orderBy: [{ createdAt: "desc" }, { id: "desc" }],

    take: 50,
  });

  return { workspace, payments };
}
