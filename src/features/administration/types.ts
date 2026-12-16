export type AdminResult =
  | {
      status: "success";
      message: string;
      inviteUrl?: string;
      destination?: string;
    }
  | {
      status: "error";
      message: string;
    };

export class AdminRuleError extends Error {}