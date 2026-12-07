import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { getMyMemberships } from "@/features/organizations/queries";

export const metadata: Metadata = {
  title: "Dashboard",
};

async function DashboardEntry(): Promise<ReactNode> {
  const memberships = await getMyMemberships();
  const firstMembership = memberships[0];

  if (!firstMembership) {
    redirect("/onboarding");
  }

  redirect(`/dashboard/${firstMembership.organization.slug}`);
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <main className="page-loading" role="status">
          Loading your workspace...
        </main>
      }
    >
      <DashboardEntry />
    </Suspense>
  );
}