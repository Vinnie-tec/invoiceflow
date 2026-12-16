import "server-only";

import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  renderToBuffer,
} from "@react-pdf/renderer";

import type { Prisma } from "@/generated/prisma/client";

import { minorToMajor } from "../money";

type InvoiceWithItems = Prisma.InvoiceGetPayload<{
  include: { items: true };
}>;

const styles = StyleSheet.create({
  page: {
    padding: 42,
    paddingBottom: 65,
    fontFamily: "Helvetica",
    fontSize: 10,
    color: "#18181B",
    backgroundColor: "#FFFFFF",
    lineHeight: 1.5,
  },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E0D8",
    paddingBottom: 22,
    marginBottom: 25,
  },

  seller: {
    width: "60%",
  },

  brand: {
    fontSize: 23,
    fontFamily: "Times-Roman",
    marginBottom: 5,
  },

  heading: {
    fontSize: 22,
    color: "#A67C52",
  },

  muted: {
    color: "#636366",
    fontSize: 9,
  },

  label: {
    fontSize: 9,
    color: "#A67C52",
    marginBottom: 6,
  },

  bold: {
    fontFamily: "Helvetica-Bold",
  },

  identity: {
    width: "35%",
    textAlign: "right",
  },

  information: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 28,
  },

  informationColumn: {
    width: "46%",
  },

  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#EFECE6",
    padding: 9,
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
  },

  tableRow: {
    flexDirection: "row",
    padding: 9,
    borderBottomWidth: 1,
    borderBottomColor: "#EFECE6",
  },

  description: {
    width: "40%",
    paddingRight: 8,
  },

  quantity: {
    width: "10%",
    textAlign: "center",
  },

  price: {
    width: "25%",
    textAlign: "right",
  },

  amount: {
    width: "25%",
    textAlign: "right",
  },

  totals: {
    width: "55%",
    marginLeft: "auto",
    marginTop: 24,
  },

  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },

  grandTotal: {
    backgroundColor: "#F9F8F6",
    padding: 14,
    marginTop: 10,
  },

  totalAmount: {
    fontSize: 20,
    color: "#A67C52",
    fontFamily: "Helvetica-Bold",
  },

  notes: {
    marginTop: 25,
  },

  footer: {
    position: "absolute",
    bottom: 28,
    left: 42,
    right: 42,
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#E5E0D8",
    paddingTop: 10,
    fontSize: 8,
    color: "#636366",
  },
});

function formatPdfMoney(value: bigint, currency: string) {
  const [whole, fraction] = minorToMajor(value).split(".");

  return `${currency} ${whole.replace(
    /\B(?=(\d{3})+(?!\d))/g,
    ",",
  )}.${fraction}`;
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
}

function InvoicePdf({ invoice }: { invoice: InvoiceWithItems }) {
  const money = (amount: bigint) => formatPdfMoney(amount, invoice.currency);

  const totals = [
    {
      label: "Subtotal",
      value: money(invoice.subtotalMinor),
    },
    {
      label: "Discount",
      value: `- ${money(invoice.discountMinor)}`,
    },
    {
      label: `Tax (${minorToMajor(BigInt(invoice.taxRateBps))}%)`,
      value: money(invoice.taxMinor),
    },
  ];

  return (
    <Document
      title={`Invoice ${invoice.number}`}
      author={invoice.sellerName}
      subject="Invoice"
    >
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={styles.seller}>
            <Text style={styles.brand}>{invoice.sellerName}</Text>

            <Text style={styles.muted}>Professional invoice</Text>
          </View>

          <View style={styles.identity}>
            <Text style={styles.heading}>INVOICE</Text>

            <Text style={styles.bold}>{invoice.number}</Text>
          </View>
        </View>

        <View style={styles.information}>
          <View style={styles.informationColumn}>
            <Text style={styles.label}>BILL TO</Text>

            <Text style={styles.bold}>
              {invoice.clientCompanyName ?? invoice.clientName}
            </Text>

            {invoice.clientCompanyName && <Text>{invoice.clientName}</Text>}

            <Text>{invoice.clientEmail}</Text>

            {invoice.clientBillingAddress && (
              <Text>{invoice.clientBillingAddress}</Text>
            )}

            {invoice.clientTaxId && <Text>Tax ID: {invoice.clientTaxId}</Text>}
          </View>

          <View style={styles.informationColumn}>
            <Text style={styles.label}>INVOICE DETAILS</Text>

            <Text>
              Issue date:{" "}
              {invoice.issuedAt ? formatDate(invoice.issuedAt) : "Not issued"}
            </Text>

            <Text>Payment due: {formatDate(invoice.dueDate)}</Text>

            <Text>Currency: {invoice.currency}</Text>
          </View>
        </View>

        <View style={styles.tableHeader} minPresenceAhead={35}>
          <Text style={styles.description}>Description</Text>
          <Text style={styles.quantity}>Qty</Text>
          <Text style={styles.price}>Unit price</Text>
          <Text style={styles.amount}>Amount</Text>
        </View>

        {invoice.items.map((item) => (
          <View key={item.id} style={styles.tableRow} wrap={false}>
            <Text style={styles.description}>{item.description}</Text>

            <Text style={styles.quantity}>{item.quantity}</Text>

            <Text style={styles.price}>{money(item.unitPriceMinor)}</Text>

            <Text style={styles.amount}>{money(item.amountMinor)}</Text>
          </View>
        ))}

        <View style={styles.totals} wrap={false}>
          {totals.map((total) => (
            <View key={total.label} style={styles.totalRow}>
              <Text>{total.label}</Text>
              <Text>{total.value}</Text>
            </View>
          ))}

          <View style={styles.grandTotal}>
            <Text style={styles.muted}>INVOICE TOTAL</Text>

            <Text style={styles.totalAmount}>{money(invoice.totalMinor)}</Text>
          </View>
        </View>

        {invoice.notes && (
          <View style={styles.notes}>
            <Text style={styles.label}>NOTES & PAYMENT TERMS</Text>

            <Text>{invoice.notes}</Text>
          </View>
        )}

        <View style={styles.footer} fixed>
          <Text>Thank you for your business.</Text>

          <Text
            render={({
              pageNumber,
              totalPages,
            }: {
              pageNumber: number;
              totalPages: number;
            }) => `Page ${pageNumber} of ${totalPages}`}
          />
        </View>
      </Page>
    </Document>
  );
}

export async function renderInvoicePdf(invoice: InvoiceWithItems) {
  if (
    invoice.status === "DRAFT" ||
    invoice.status === "VOID" ||
    !invoice.number
  ) {
    throw new Error("Invoice PDF unavailable.");
  }

  return renderToBuffer(<InvoicePdf invoice={invoice} />);
}
