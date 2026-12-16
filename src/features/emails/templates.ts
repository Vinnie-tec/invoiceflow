import "server-only";

import type { Invoice } from "@/generated/prisma/client";
import type { EmailKind } from "@/generated/prisma/enums";

import { formatMoney } from "@/features/invoices/money";

export function escapeHtml(value: string): string {
  const entities: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };

  return value.replace(
    /[&<>"']/g,
    (character) => entities[character],
  );
}

export function buildInvoiceEmail(
  invoice: Invoice,
  kind: EmailKind,
) {
  const isReminder = kind === "REMINDER";

  const balance =
    invoice.totalMinor - invoice.paidMinor;

  const formattedBalance = formatMoney(
    balance,
    invoice.currency,
  );

  const dueDate = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(invoice.dueDate);

  const subject = isReminder
    ? `Payment reminder - ${invoice.number}`
    : `Your invoice ${invoice.number}`;

  const heading = isReminder
    ? "A friendly reminder."
    : "Your invoice is ready.";

  const introduction = isReminder
    ? `Your invoice from ${invoice.sellerName} is overdue.`
    : `${invoice.sellerName} has prepared an invoice for you.`;

  const attachmentMessage = isReminder
    ? "Please review your outstanding balance."
    : "Your invoice is attached as a PDF.";

  const bodyText = [
    `Hello ${invoice.clientName},`,
    "",
    introduction,
    "",
    `Invoice: ${invoice.number}`,
    `Outstanding balance: ${formattedBalance}`,
    `Payment due: ${dueDate}`,
    "",
    attachmentMessage,
    "The balance shown is as of email preparation.",
    "",
    "Thank you for your business.",
    "",
    "InvoiceFlow - Test environment",
  ].join("\n");

  const bodyHtml = `
    <div style="
      max-width:600px;
      margin:auto;
      padding:28px;
      background:#F9F8F6;
      color:#18181B;
      font-family:Arial,sans-serif;
    ">
      <div style="
        background:#18181B;
        color:#F9F8F6;
        padding:20px;
        border-radius:10px;
        font-size:20px;
        font-weight:bold;
      ">
        InvoiceFlow.
      </div>

      <h1 style="
        font-family:Georgia,serif;
        font-weight:normal;
        font-size:32px;
        margin-top:30px;
      ">
        ${escapeHtml(heading)}
      </h1>

      <p>Hello ${escapeHtml(invoice.clientName)},</p>

      <p>${escapeHtml(introduction)}</p>

      <div style="
        padding:24px;
        margin:24px 0;
        background:#EFECE6;
        border-radius:12px;
      ">
        <p style="color:#636366;font-size:12px;">
          OUTSTANDING BALANCE
        </p>

        <strong style="font-size:30px;">
          ${escapeHtml(formattedBalance)}
        </strong>

        <p>Invoice ${escapeHtml(invoice.number ?? "")}</p>

        <p>Payment due: ${escapeHtml(dueDate)}</p>
      </div>

      <p>${escapeHtml(attachmentMessage)}</p>

      <p style="font-size:12px;color:#636366;">
        The balance shown is as of email preparation.
      </p>

      <p>Thank you for your business.</p>

      <p style="font-size:12px;color:#636366;">
        InvoiceFlow - Test environment
      </p>
    </div>
  `;

  return {
    subject,
    bodyText,
    bodyHtml,
  };
}