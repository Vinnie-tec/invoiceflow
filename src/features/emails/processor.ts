import "server-only";

import { Resend } from "resend";

import { prisma } from "@/lib/prisma";

import {
  renderInvoicePdf,
} from "@/features/invoices/pdf/invoice-pdf";

import {
  getAppUrl,
  hashPaymentToken,
} from "@/features/payments/tokens";

import {
  PAYSTACK_MIN_NGN_MINOR,
} from "@/features/payments/providers/paystack";

import {
  getEmailConfig,
  deriveEmailPaymentToken,
} from "./config";

import {
  buildInvoiceEmail,
  escapeHtml,
} from "./templates";

const MAX_ATTEMPTS = 6;
const RETRY_WINDOW_MS = 20 * 60 * 60 * 1000;
const CLAIM_LEASE_MS = 5 * 60 * 1000;

function loadDelivery(id: string) {
  return prisma.emailDelivery.findUnique({
    where: { id },

    include: {
      invoice: {
        include: {
          items: {
            orderBy: { position: "asc" },
          },

          organization: {
            select: {
              paystackSubaccountCode: true,
            },
          },
        },
      },
    },
  });
}

export async function processEmailDelivery(id: string) {
  const config = getEmailConfig();

  if (!config) {
    return { outcome: "disabled" };
  }

  const job = await loadDelivery(id);

  if (
    !job ||
    job.status !== "QUEUED" ||
    job.nextAttemptAt > new Date()
  ) {
    return { outcome: "skipped" };
  }

  if (
    job.attempts >= MAX_ATTEMPTS ||
    (
      job.firstAttemptAt &&
      Date.now() - job.firstAttemptAt.getTime() >= RETRY_WINDOW_MS
    )
  ) {
    await prisma.emailDelivery.updateMany({
      where: {
        id,
        status: "QUEUED",
        attempts: job.attempts,
      },

      data: {
        status: "REVIEW",
        lastError: "RETRY_LIMIT_EXCEEDED",
      },
    });

    return { outcome: "review" };
  }

  const attempt = job.attempts + 1;

  const claimed = await prisma.emailDelivery.updateMany({
    where: {
      id,
      status: "QUEUED",
      attempts: job.attempts,

      nextAttemptAt: {
        lte: new Date(),
      },
    },

    data: {
      attempts: {
        increment: 1,
      },

      nextAttemptAt: new Date(
        Date.now() + CLAIM_LEASE_MS,
      ),
    },
  });

  if (claimed.count !== 1) {
    return { outcome: "skipped" };
  }

  const claimWhere = {
    id,
    status: "QUEUED" as const,
    attempts: attempt,
  };

  let failureReason = "EMAIL_PREPARATION_FAILED";

  try {
    const invoice = job.invoice;

    if (
      job.recipient !== config.testRecipient ||
      job.recipient !== invoice.clientEmail.toLowerCase()
    ) {
      await prisma.emailDelivery.updateMany({
        where: claimWhere,

        data: {
          status: "REVIEW",
          lastError: "RECIPIENT_NOT_ALLOWED",
        },
      });

      return { outcome: "review" };
    }

    const outstanding =
      invoice.totalMinor - invoice.paidMinor;

    const payable =
      (invoice.status === "ISSUED" ||
        invoice.status === "PARTIALLY_PAID") &&
      outstanding > BigInt(0);

    if (
      !payable ||
      (
        job.kind === "REMINDER" &&
        !invoice.remindersEnabled
      )
    ) {
      await prisma.emailDelivery.updateMany({
        where: claimWhere,

        data: {
          status: job.firstAttemptAt
            ? "REVIEW"
            : "SKIPPED",

          lastError: "INVOICE_NO_LONGER_ELIGIBLE",
        },
      });

      return { outcome: "skipped" };
    }

    let prepared = job;

    // Persist the exact payload before contacting Resend.
    if (!job.firstAttemptAt) {
      const template = buildInvoiceEmail(
        invoice,
        job.kind,
      );

      const supportsPaymentLink =
        invoice.currency === "NGN" &&
        Boolean(invoice.organization.paystackSubaccountCode) &&
        outstanding >= PAYSTACK_MIN_NGN_MINOR;

      const token = supportsPaymentLink
        ? deriveEmailPaymentToken(
            job.id,
            config.linkSecret,
          )
        : null;

      const pdf =
        job.kind === "INVOICE"
          ? await renderInvoicePdf(invoice)
          : null;

      const saved = await prisma.emailDelivery.updateMany({
        where: {
          ...claimWhere,
          firstAttemptAt: null,
        },

        data: {
          ...template,

          fromAddress: config.from,

          attachment: pdf
            ? new Uint8Array(pdf)
            : null,

          linkOrigin: token ? getAppUrl() : null,

          paymentTokenHash: token
            ? hashPaymentToken(token)
            : null,

          paymentTokenExpiresAt: token
            ? new Date(
                Date.now() + 30 * 24 * 60 * 60 * 1000,
              )
            : null,

          firstAttemptAt: new Date(),
        },
      });

      if (saved.count !== 1) {
        return { outcome: "skipped" };
      }

      const refreshed = await loadDelivery(id);

      if (!refreshed) {
        throw new Error("Prepared delivery unavailable.");
      }

      prepared = refreshed;
    }

    if (
      !prepared.subject ||
      !prepared.bodyText ||
      !prepared.bodyHtml ||
      !prepared.fromAddress ||
      !prepared.firstAttemptAt ||
      !invoice.number ||
      prepared.attempts !== attempt ||
      prepared.status !== "QUEUED"
    ) {
      throw new Error("Incomplete email payload.");
    }

    let text = prepared.bodyText;
    let html = prepared.bodyHtml;

    if (prepared.paymentTokenHash) {
      const token = deriveEmailPaymentToken(
        prepared.id,
        config.linkSecret,
      );

      if (
        !prepared.linkOrigin ||
        hashPaymentToken(token) !== prepared.paymentTokenHash
      ) {
        failureReason = "PAYMENT_LINK_CONFIGURATION_CHANGED";

        throw new Error(failureReason);
      }

      const url = `${prepared.linkOrigin}/pay/${token}`;

      text += `\n\nView your current balance and pay:\n${url}`;

      html += `
        <div style="
          max-width:600px;
          margin:20px auto;
          text-align:center;
        ">
          <a
            href="${escapeHtml(url)}"
            style="
              display:inline-block;
              padding:16px 28px;
              color:#FFFFFF;
              background:#896427;
              border-radius:8px;
              text-decoration:none;
              font-family:Arial,sans-serif;
            "
          >
            View and pay invoice
          </a>
        </div>
      `;
    }

    // Check eligibility again immediately before sending.
    const latest = await prisma.invoice.findUnique({
      where: {
        organizationId_id: {
          organizationId: job.organizationId,
          id: job.invoiceId,
        },
      },

      select: {
        status: true,
        totalMinor: true,
        paidMinor: true,
        remindersEnabled: true,
      },
    });

    if (
      !latest ||
      !["ISSUED", "PARTIALLY_PAID"].includes(latest.status) ||
      latest.paidMinor >= latest.totalMinor ||
      (
        job.kind === "REMINDER" &&
        !latest.remindersEnabled
      )
    ) {
      await prisma.emailDelivery.updateMany({
        where: claimWhere,

        data: {
          status: job.firstAttemptAt
            ? "REVIEW"
            : "SKIPPED",

          lastError: "INVOICE_NO_LONGER_ELIGIBLE",
        },
      });

      return { outcome: "skipped" };
    }

    if (
      Date.now() - prepared.firstAttemptAt.getTime() >=
      RETRY_WINDOW_MS
    ) {
      await prisma.emailDelivery.updateMany({
        where: claimWhere,

        data: {
          status: "REVIEW",
          lastError: "RETRY_WINDOW_EXPIRED",
        },
      });

      return { outcome: "review" };
    }

    failureReason = "RESEND_REQUEST_FAILED";

    const resend = new Resend(config.apiKey);

    const { data, error } = await resend.emails.send(
      {
        from: prepared.fromAddress,
        to: [prepared.recipient],
        subject: prepared.subject,
        text,
        html,

        ...(prepared.attachment
          ? {
              attachments: [
                {
                  filename: `${invoice.number}.pdf`,
                  content: Buffer.from(prepared.attachment),
                },
              ],
            }
          : {}),
      },

      {
        idempotencyKey: `invoiceflow-email/${prepared.id}`,
      },
    );

    if (error || !data?.id) {
      throw new Error("Email provider request failed.");
    }

    failureReason = "EMAIL_COMPLETION_FAILED";

    await prisma.$transaction(async (tx) => {
      const updated = await tx.emailDelivery.updateMany({
        where: claimWhere,

        data: {
          status: "ACCEPTED",
          providerId: data.id,
          acceptedAt: new Date(),
          lastError: null,
        },
      });

      if (updated.count === 1) {
        await tx.auditLog.create({
          data: {
            organizationId: job.organizationId,
            action: "INVOICE_EMAIL_ACCEPTED",
            entityType: "Invoice",
            entityId: job.invoiceId,

            metadata: {
              deliveryId: job.id,
              providerId: data.id,
              kind: job.kind,
            },
          },
        });
      }
    });

    return { outcome: "accepted" };
  } catch {
    const exhausted = attempt >= MAX_ATTEMPTS;

    await prisma.emailDelivery.updateMany({
      where: claimWhere,

      data: {
        status: exhausted ? "REVIEW" : "QUEUED",
        lastError: failureReason,

        nextAttemptAt: new Date(
          Date.now() + 2 ** (attempt - 1) * 60 * 1000,
        ),
      },
    });

    return {
      outcome: exhausted ? "review" : "retry",
    };
  }
}