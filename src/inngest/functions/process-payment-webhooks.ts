import { cron } from "inngest";

import { inngest } from "../client";

import { prisma } from "@/lib/prisma";

import {
  processWebhookEvent,
} from "@/features/payments/webhooks/processor";

export const processPaymentWebhooks =
  inngest.createFunction(
    {
      id: "process-payment-webhooks",

      name: "Process payment webhooks",

      triggers: cron("* * * * *"),

      retries: 3,

      concurrency: {
        limit: 1,
      },
    },

    async ({ step }) => {
      const events = await step.run(
        "load-pending-webhook-events",

        async () => {
          return prisma.webhookEvent.findMany({
            where: {
              status: "PENDING",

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

      for (const event of events) {
        const result = await step.run(
          `process-webhook-${event.id}`,

          async () => {
            return processWebhookEvent(event.id);
          },
        );

        results.push(result);
      }

      return {
        selected: events.length,

        processed: results.filter(
          (result) => result.outcome === "processed",
        ).length,

        retrying: results.filter(
          (result) => result.outcome === "retry",
        ).length,

        requiresReview: results.filter(
          (result) => result.outcome === "review",
        ).length,
      };
    },
  );