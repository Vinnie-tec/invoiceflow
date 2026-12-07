"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  Layers,
  Plus,
  ChevronDown,
} from "lucide-react";

import type { Role } from "@/generated/prisma/enums";

import { hasPermission } from "@/lib/auth/permissions";

import {
  dashboardNavigation,
  isNavigationActive,
} from "./dashboard-navigation";

import type {
  WorkspaceSummary,
  WorkspaceMembership,
} from "./types";

type DashboardSidebarProps = {
  organization: WorkspaceSummary;
  memberships: WorkspaceMembership[];
  role: Role;
  pathname: string;
  onNavigate?: () => void;
};

export function DashboardSidebar({
  organization,
  memberships,
  role,
  pathname,
  onNavigate,
}: DashboardSidebarProps) {
  const router = useRouter();

  const basePath = `/dashboard/${organization.slug}`;

  const navigation = dashboardNavigation.filter(
    (item) => hasPermission(role, item.permission),
  );

  function handleWorkspaceChange(slug: string) {
    const membership = memberships.find(
      (item) => item.organization.slug === slug,
    );

    if (!membership) return;

    onNavigate?.();

    router.push(
      `/dashboard/${membership.organization.slug}`,
    );
  }

  return (
    <div className="dashboard-sidebar">
      <div className="dashboard-sidebar__header">
        <Link
          href={basePath}
          className="brand"
          onClick={onNavigate}
        >
          <Layers size={26} aria-hidden="true" />

          <span className="brand__name">
            InvoiceFlow.
          </span>
        </Link>
      </div>

      <section className="workspace-switcher">
        <span
          className="workspace-switcher__label"
          aria-hidden="true"
        >
          Current workspace
        </span>

        <div className="workspace-switcher__control">
          <div
            className="workspace-switcher__avatar"
            aria-hidden="true"
          >
            {organization.name.charAt(0).toUpperCase()}
          </div>

          <div className="workspace-switcher__details">
            <select
              aria-label="Switch workspace"
              className="workspace-switcher__select"
              value={organization.slug}
              onChange={(event) =>
                handleWorkspaceChange(event.target.value)
              }
            >
              {memberships.map(({ organization: item }) => (
                <option key={item.id} value={item.slug}>
                  {item.name}
                </option>
              ))}
            </select>

            <span className="workspace-switcher__role">
              {role.toLowerCase()}
            </span>
          </div>

          <ChevronDown
            size={16}
            className="workspace-switcher__chevron"
            aria-hidden="true"
          />
        </div>

        <Link
          href="/onboarding"
          className="workspace-switcher__create"
          onClick={onNavigate}
        >
          <Plus size={16} aria-hidden="true" />

          <span>New workspace</span>
        </Link>
      </section>

      <nav
        className="dashboard-nav"
        aria-label="Workspace navigation"
      >
        <p className="dashboard-nav__heading">
          Workspace
        </p>

        <ul className="dashboard-nav__list">
          {navigation.map((item) => {
            const href = `${basePath}${item.path}`;

            const active = isNavigationActive(
              pathname,
              href,
              item.path === "",
            );

            const Icon = item.icon;

            return (
              <li
                key={item.label}
                className="dashboard-nav__item"
              >
                {item.available ? (
                  <Link
                    href={href}
                    onClick={onNavigate}
                    aria-current={
                      active ? "page" : undefined
                    }
                    className={`dashboard-nav__link${
                      active
                        ? " dashboard-nav__link--active"
                        : ""
                    }`}
                  >
                    <Icon size={19} aria-hidden="true" />

                    <span>{item.label}</span>
                  </Link>
                ) : (
                  <span
                    className="dashboard-nav__link dashboard-nav__link--disabled"
                    aria-disabled="true"
                  >
                    <Icon size={19} aria-hidden="true" />

                    <span>{item.label}</span>

                    <span className="dashboard-nav__badge">
                      Soon
                    </span>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      <footer className="dashboard-sidebar__footer">
        <span className="dashboard-sidebar__signature">
          InvoiceFlow.
        </span>

        <p>Clarity in every transaction.</p>
      </footer>
    </div>
  );
}