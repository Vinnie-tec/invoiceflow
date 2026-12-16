import { serve } from "inngest/next";

import { inngest } from "@/inngest/client";

import {
  processPaymentWebhooks,
} from "@/inngest/functions/process-payment-webhooks";

import {
  processEmailDeliveries,
} from "@/inngest/functions/process-email-deliveries";

import {
  scheduleInvoiceReminders,
} from "@/inngest/functions/schedule-invoice-reminders";

// export const runtime = "nodejs";

export const { GET, POST, PUT } = serve({
  client: inngest,

  functions: [
    processPaymentWebhooks,
    processEmailDeliveries,
    scheduleInvoiceReminders,
  ],
});