import { Suspense, type ReactNode } from "react";

import {
  getMyMemberships,
  requireWorkspace,
} from "@/features/organizations/queries";

import { DashboardShell } from "@/components/dashboard/dashboard-shell";

import { PageLoader } from "@/components/ui/page-loader";

type WorkspaceLayoutProps = {
  children: ReactNode;
  params: Promise<{
    slug: string;
  }>;
};

async function WorkspaceLayoutContent({
  children,
  params,
}: WorkspaceLayoutProps) {
  const { slug } = await params;

  const workspace = await requireWorkspace(slug);

  const memberships = await getMyMemberships();

  return (
    <DashboardShell
      organization={workspace.organization}
      memberships={memberships}
      role={workspace.role}
    >
      {children}
    </DashboardShell>
  );
}

export default function WorkspaceLayout(
  props: WorkspaceLayoutProps,
) {
  return (
    <Suspense
      fallback={
        <PageLoader message="Preparing your workspace..." />
      }
    >
      <WorkspaceLayoutContent {...props} />
    </Suspense>
  );
}