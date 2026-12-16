"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useClerk } from "@clerk/nextjs";
import { LogOut, LoaderCircle } from "lucide-react";
import { useToast } from "@/components/app-providers";

export function SignOutButton() {
  const router = useRouter();
  const { signOut } = useClerk();
  const showToast = useToast();
  const [isPending, setIsPending] = useState(false);

  async function handleSignOut() {
    if (isPending) return;
    setIsPending(true);

    try {
      await signOut();
      showToast("You have been signed out successfully.", "success");
      router.push("/sign-in");
      router.refresh();
    } catch {
      showToast("Unable to sign out. Please try again.", "error");
      setIsPending(false);
    }
  }

  return (
    <button
      type="button"
      className="sign-out-button"
      disabled={isPending}
      onClick={handleSignOut}
      aria-busy={isPending}
      aria-label={isPending ? "Signing out" : "Sign out"}
    >
      {isPending ? (
        <LoaderCircle
          size={18}
          className="sign-out-button__spinner"
          aria-hidden="true"
        />
      ) : (
        <LogOut size={18} aria-hidden="true" />
      )}

      <span className="sign-out-button__label">
        {isPending ? "Signing out..." : "Sign out"}
      </span>
    </button>
  );
}