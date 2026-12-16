import type { Role } from "@/generated/prisma/enums";

export type Permission =
  | "dashboard:view"
  | "clients:view"
  | "clients:manage"
  | "invoices:view"
  | "invoices:create"
  | "invoices:update"
  | "invoices:send"
  | "payments:view"
  | "payments:reconcile"
  | "reports:view"
  | "members:manage"
  | "organization:manage"
  | "payment-settings:manage"
  | "audit:view"
  | "invoices:void";

const rolePermissions: Record<Role, readonly Permission[]> = {
  OWNER: [
    "dashboard:view",
    "clients:view",
    "clients:manage",
    "invoices:view",
    "invoices:create",
    "invoices:update",
    "invoices:send",
    "payments:view",
    "payments:reconcile",
    "reports:view",
    "members:manage",
    "organization:manage",
    "payment-settings:manage",
    "audit:view",
    "invoices:void",
  ],

  ACCOUNTANT: [
    "dashboard:view",
    "clients:view",
    "clients:manage",
    "invoices:view",
    "invoices:create",
    "invoices:update",
    "invoices:send",
    "payments:view",
    "payments:reconcile",
    "reports:view",
    "audit:view",
  ],

  VIEWER: [
    "dashboard:view",
    "clients:view",
    "invoices:view",
    "payments:view",
    "reports:view",
  ],
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return rolePermissions[role].includes(permission);
}
