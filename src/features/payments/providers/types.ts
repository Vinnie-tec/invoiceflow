export type InitializePaymentInput = {
  reference: string;
  email: string;
  amountMinor: bigint;
  currency: string;
  callbackUrl: string;
  settlementAccount: string;
};

export type InitializedPayment = {
  reference: string;
  checkoutUrl: string;
};

export type VerifiedPayment = {
  reference: string;
  amountMinor: bigint;
  currency: string;
  status: string;
  environment: "test" | "live";
};

export interface PaymentGateway {
  initialize(
    input: InitializePaymentInput,
  ): Promise<InitializedPayment>;

  verify(reference: string): Promise<VerifiedPayment>;
}