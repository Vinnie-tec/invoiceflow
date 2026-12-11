export type PaymentLinkState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | {
      status: "success";
      message: string;
      url: string;
    };

export type CheckoutActionState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | {
      status: "success";
      message: string;
      checkoutUrl: string;
    };

export type PaymentVerificationState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "success"; message: string };

export type PaymentRefreshState =
  | { status: "idle" }
  | {
      status: "success" | "info" | "error";
      message: string;
    };

export class PaymentRuleError extends Error {}
