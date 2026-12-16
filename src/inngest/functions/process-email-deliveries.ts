import { cron } from "inngest";

import { inngest } from "../client";
import { prisma } from "@/lib/prisma";

import {
  processEmailDelivery,
} from "@/features/emails/processor";

export const processEmailDeliveries =
  inngest.createFunction(
    {
      id: "process-email-deliveries",
      name: "Process invoice emails",

      triggers: cron("* * * * *"),

      retries: 3,

      concurrency: {
        limit: 1,
      },
    },

    async ({ step }) => {
      const deliveries = await step.run(
        "load-pending-email-deliveries",

        async () => {
          if (process.env.EMAIL_ENABLED !== "true") {
            return [];
          }

          return prisma.emailDelivery.findMany({
            where: {
              status: "QUEUED",

              nextAttemptAt: {
                lte: new Date(),
              },
            },

            select: {
              id: true,
            },

            orderBy: [
              { nextAttemptAt: "asc" },
              { id: "asc" },
            ],

            take: 20,
          });
        },
      );

      const results: Array<{
        outcome: string;
      }> = [];

      for (const delivery of deliveries) {
        const result = await step.run(
          `send-email-${delivery.id}`,

          () => processEmailDelivery(delivery.id),
        );

        results.push(result);
      }

      return {
        selected: deliveries.length,

        accepted: results.filter(
          (result) => result.outcome === "accepted",
        ).length,

        review: results.filter(
          (result) => result.outcome === "review",
        ).length,
      };
    },
  );