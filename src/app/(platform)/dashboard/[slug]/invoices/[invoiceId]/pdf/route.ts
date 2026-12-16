import { getInvoice } from "@/features/invoices/queries";

import { renderInvoicePdf } from "@/features/invoices/pdf/invoice-pdf";

// export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: {
    params: Promise<{
      slug: string;
      invoiceId: string;
    }>;
  },
) {
  const { slug, invoiceId } = await context.params;

  const { invoice } = await getInvoice(slug, invoiceId);

  if (
    invoice.status === "DRAFT" ||
    invoice.status === "VOID" ||
    !invoice.number
  ) {
    return new Response("Invoice PDF unavailable.", {
      status: 404,
    });
  }

  const pdf = await renderInvoicePdf(invoice);

  const filename = invoice.number.replace(/[^a-zA-Z0-9_-]/g, "_");

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",

      "Content-Disposition": `attachment; filename="${filename}.pdf"`,

      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
