import { serve } from "inngest/next";
import { inngest } from "@/inngest/client";
import {
  // your imported functions
} from "@/inngest/functions/process-payment-webhooks";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [
    // ...
  ],
});