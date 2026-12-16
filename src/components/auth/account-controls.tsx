"use client";

import Link from "next/link";
import { useUser } from "@clerk/nextjs";
import { ArrowUpRight } from "lucide-react";

import { SignOutButton } from "@/components/auth/sign-out-button";

export function AccountControls({
  showAuthLinks = false,
}: {
  showAuthLinks?: boolean;
}) {
  const { isLoaded, isSignedIn, user } = useUser();

  if (!isLoaded) {
    return (
      <div
        className={showAuthLinks ? "landing-header__nav" : "account-controls"}
        aria-busy="true"
        aria-label="Loading account"
      />
    );
  }

  if (!isSignedIn || !user) {
    return showAuthLinks ? (
      <nav className="landing-header__nav" aria-label="Account">
        <Link href="/sign-in" className="button button--ghost">
          Sign in
        </Link>
        <Link href="/sign-up" className="button button--primary">
          Get started
          <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </nav>
    ) : null;
  }

  const name =
    user.fullName ||
    [user.firstName, user.lastName].filter(Boolean).join(" ") ||
    "Your account";
  const email = user.primaryEmailAddress?.emailAddress;
  const initial = (user.firstName?.[0] ?? email?.[0] ?? "U").toUpperCase();

  return (
    <div
      className={`account-controls${showAuthLinks ? " account-controls--landing" : " account-controls--dashboard"}`}
    >
      <span className="account-controls__avatar" aria-hidden="true">
        {initial}
      </span>
      <span className="account-controls__identity">
        <span className="account-controls__name">{name}</span>
        {email && <span className="account-controls__email">{email}</span>}
      </span>
      <SignOutButton />
    </div>
  );
}
