import {
  LayoutDashboard,
  FileText,
  Users,
  CreditCard,
  ChartColumn,
  ScrollText,
  Settings,
  type LucideIcon,
} from "lucide-react";

import type { Permission } from "@/lib/auth/permissions";

type NavigationItem = {
  label: string;
  path: string;
  icon: LucideIcon;
  permission: Permission;
  available: boolean;
};

export const dashboardNavigation = [
  {
    label: "Overview",
    path: "",
    icon: LayoutDashboard,
    permission: "dashboard:view",
    available: true,
  },
  {
    label: "Invoices",
    path: "/invoices",
    icon: FileText,
    permission: "invoices:view",
    available: false,
  },
  {
    label: "Clients",
    path: "/clients",
    icon: Users,
    permission: "clients:view",
    available: false,
  },
  {
    label: "Payments",
    path: "/payments",
    icon: CreditCard,
    permission: "payments:view",
    available: false,
  },
  {
    label: "Reports",
    path: "/reports",
    icon: ChartColumn,
    permission: "reports:view",
    available: false,
  },
  {
    label: "Audit log",
    path: "/audit",
    icon: ScrollText,
    permission: "audit:view",
    available: false,
  },
  {
    label: "Settings",
    path: "/settings",
    icon: Settings,
    permission: "organization:manage",
    available: false,
  },
] satisfies NavigationItem[];

export function isNavigationActive(
  pathname: string,
  href: string,
  isOverview: boolean,
): boolean {
  if (isOverview) {
    return pathname === href;
  }

  return (
    pathname === href ||
    pathname.startsWith(`${href}/`)
  );
}