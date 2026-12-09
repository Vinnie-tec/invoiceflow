import { Link2Off } from "lucide-react";

export default function PaymentLinkNotFound() {
  return (
    <section className="payment-link-not-found">
      <div className="payment-link-not-found__icon">
        <Link2Off size={36} aria-hidden="true" />
      </div>

      <h1 className="payment-link-not-found__title">
        This payment link is unavailable.
      </h1>

      <p className="payment-link-not-found__description">
        The link may have expired or been replaced.
        Please request a new payment link from the
        business that sent your invoice.
      </p>
    </section>
  );
}