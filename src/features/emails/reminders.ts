import "server-only";

import { prisma } from "@/lib/prisma";

import { getEmailConfig } from "./config";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export async function queueOverdueReminders() {
  const config = getEmailConfig();

  if (!config) {
    return { selected: 0, queued: 0 };
  }

  const now = new Date();

  const today = now.toISOString().slice(0, 10);

  const todayStart = new Date(
    `${today}T00:00:00.000Z`,
  );

  const sevenDaysAgo = new Date(
    now.getTime() - SEVEN_DAYS_MS,
  );

  const invoices = await prisma.invoice.findMany({
    where: {
      status: {
        in: ["ISSUED", "PARTIALLY_PAID"],
      },

      remindersEnabled: true,
      clientEmail: config.testRecipient,

      dueDate: {
        lt: todayStart,
      },

      AND: [
        {
          emailDeliveries: {
            some: {
              kind: "INVOICE",
              status: "ACCEPTED",
            },
          },
        },
        {
          emailDeliveries: {
            none: {
              kind: "REMINDER",

              createdAt: {
                gte: sevenDaysAgo,
              },
            },
          },
        },
        {
          emailDeliveries: {
            none: {
              kind: "REMINDER",

              status: {
                in: ["QUEUED", "REVIEW"],
              },
            },
          },
        },
      ],
    },

    select: {
      id: true,
      organizationId: true,
      clientEmail: true,
      totalMinor: true,
      paidMinor: true,
    },

    orderBy: [
      { dueDate: "asc" },
      { id: "asc" },
    ],

    take: 100,
  });

  const eligible = invoices.filter(
    (invoice) =>
      invoice.totalMinor > invoice.paidMinor,
  );

  if (eligible.length === 0) {
    return {
      selected: invoices.length,
      queued: 0,
    };
  }

  const created = await prisma.emailDelivery.createMany({
    data: eligible.map((invoice) => ({
      organizationId: invoice.organizationId,
      invoiceId: invoice.id,

      recipient: invoice.clientEmail,

      kind: "REMINDER",

      dedupeKey: `reminder:${invoice.id}:${today}`,
    })),

    skipDuplicates: true,
  });

  return {
    selected: invoices.length,
    queued: created.count,
  };
}