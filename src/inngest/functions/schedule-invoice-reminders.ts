import { cron } from "inngest";

import { inngest } from "../client";

import {
  queueOverdueReminders,
} from "@/features/emails/reminders";

export const scheduleInvoiceReminders =
  inngest.createFunction(
    {
      id: "schedule-invoice-reminders",
      name: "Schedule overdue invoice reminders",

      triggers: cron("0 9 * * *"),

      retries: 3,

      concurrency: {
        limit: 1,
      },
    },

    async ({ step }) => {
      return step.run(
        "queue-overdue-reminders",
        () => queueOverdueReminders(),
      );
    },
  );