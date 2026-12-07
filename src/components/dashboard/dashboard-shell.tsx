"use client";

import { useEffect, useRef, type ReactNode } from "react";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";

import {
  Menu,
  X,
  ChevronRight,
} from "lucide-react";

import type { Role } from "@/generated/prisma/enums";

import { DashboardSidebar } from "./dashboard-sidebar";

import {
  dashboardNavigation,
  isNavigationActive,
} from "./dashboard-navigation";

import type {
  WorkspaceSummary,
  WorkspaceMembership,
} from "./types";

type DashboardShellProps = {
  children: ReactNode;
  organization: WorkspaceSummary;
  memberships: WorkspaceMembership[];
  role: Role;
};

export function DashboardShell({
  children,
  organization,
  memberships,
  role,
}: DashboardShellProps) {
  const pathname = usePathname();

  const drawerRef = useRef<HTMLDialogElement>(null);

  const basePath = `/dashboard/${organization.slug}`;

  const currentPage = dashboardNavigation.find(
    (item) =>
      isNavigationActive(
        pathname,
        `${basePath}${item.path}`,
        item.path === "",
      ),
  );

  function openDrawer() {
    const drawer = drawerRef.current;

    if (drawer && !drawer.open) {
      drawer.showModal();
    }
  }

  function closeDrawer() {
    drawerRef.current?.close();
  }

  useEffect(() => {
    drawerRef.current?.close();
  }, [pathname]);

  const sidebarProps = {
    organization,
    memberships,
    role,
    pathname,
  };

  return (
    <div className="dashboard-shell">
      <a
        href="#dashboard-content"
        className="dashboard-shell__skip-link"
      >
        Skip to content
      </a>

      <aside className="dashboard-shell__sidebar">
        <DashboardSidebar {...sidebarProps} />
      </aside>

      <dialog
        ref={drawerRef}
        className="dashboard-drawer"
        aria-label="Workspace navigation"
      >
        <div className="dashboard-drawer__header">
          <span>Navigation</span>

          <button
            type="button"
            className="icon-button dashboard-drawer__close"
            aria-label="Close navigation"
            onClick={closeDrawer}
          >
            <X size={22} aria-hidden="true" />
          </button>
        </div>

        <DashboardSidebar
          {...sidebarProps}
          onNavigate={closeDrawer}
        />
      </dialog>

      <div className="dashboard-shell__body">
        <header className="dashboard-topbar">
          <div className="dashboard-topbar__left">
            <button
              type="button"
              className="icon-button dashboard-topbar__menu"
              aria-label="Open navigation"
              aria-haspopup="dialog"
              onClick={openDrawer}
            >
              <Menu size={23} aria-hidden="true" />
            </button>

            <nav
              className="dashboard-breadcrumb"
              aria-label="Breadcrumb"
            >
              <Link
                href={basePath}
                className="dashboard-breadcrumb__workspace"
              >
                {organization.name}
              </Link>

              <ChevronRight
                size={15}
                aria-hidden="true"
              />

              <span
                className="dashboard-breadcrumb__current"
              >
                {currentPage?.label ?? "Workspace"}
              </span>
            </nav>
          </div>

          <div className="dashboard-topbar__actions">
            <span className="dashboard-topbar__currency">
              {organization.defaultCurrency}
            </span>

            <span
              className="dashboard-topbar__divider"
              aria-hidden="true"
            />

            <div className="dashboard-account">
              <UserButton
                appearance={{
                  elements: {
                    rootBox: "dashboard-account__root",
                    avatarBox: "dashboard-account__avatar",
                    userButtonTrigger:
                      "dashboard-account__trigger",
                  },
                }}
              />
            </div>
          </div>
        </header>

        <main
          id="dashboard-content"
          className="dashboard-shell__content"
          tabIndex={-1}
        >
          {children}
        </main>
      </div>
    </div>
  );
}