import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { Users, ShieldCheck } from "lucide-react";
import { getAppUrl } from "@/features/payments/tokens";
import { acceptInvitation } from "@/features/administration/invitations";
import { AdminForm } from "@/features/administration/components/admin-form";

export const metadata: Metadata = {
  title: "Join workspace",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

async function JoinWorkspaceContent({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  if (!/^[a-f0-9]{64}$/.test(token)) {
    notFound();
  }

  const { userId, redirectToSignIn } = await auth();

  if (!userId) {
    return redirectToSignIn({
      returnBackUrl: `${getAppUrl()}/join/${token}`,
    });
  }

  return (
    <section className="join-workspace__card">
      <div className="join-workspace__icon">
        <Users size={32} aria-hidden="true" />
      </div>

      <h1 className="join-workspace__title">Join your team.</h1>

      <p className="join-workspace__description">
        You have been invited to an InvoiceFlow workspace. Accept the invitation
        using the email address that was invited.
      </p>

      <AdminForm
        action={acceptInvitation.bind(null, token)}
        submitLabel="Accept invitation"
        className="join-workspace__form"
      />

      <div className="join-workspace__notice">
        <ShieldCheck size={17} aria-hidden="true" />
        <span>Access is restricted to the verified recipient.</span>
      </div>

      <Link href="/dashboard" className="button button--secondary">
        Back to dashboard
      </Link>
    </section>
  );
}

export default function JoinWorkspacePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <main className="join-workspace">
      <Suspense
        fallback={
          <section className="join-workspace__card" aria-busy="true">
            <h1 className="join-workspace__title">Join your team.</h1>
            <p className="join-workspace__description">
              Loading invitation details...
            </p>
          </section>
        }
      >
        <JoinWorkspaceContent params={params} />
      </Suspense>
    </main>
  );
}