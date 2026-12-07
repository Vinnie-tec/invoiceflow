"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  Archive,
  ArchiveRestore,
  LoaderCircle,
} from "lucide-react";

import { useToast } from "@/components/app-providers";
import { setClientArchived } from "../actions";

type ClientStatusButtonProps = {
  slug: string;
  clientId: string;
  version: number;
  archived: boolean;
};

export function ClientStatusButton({
  slug,
  clientId,
  version,
  archived,
}: ClientStatusButtonProps) {
  const router = useRouter();
  const showToast = useToast();

  const [confirming, setConfirming] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleConfirm() {
    startTransition(async () => {
      const result = await setClientArchived(
        slug,
        clientId,
        version,
        !archived,
      );

      if (result.status === "error") {
        showToast(result.message, "error");
        return;
      }

      if (result.status === "success") {
        showToast(result.message, "success");

        setConfirming(false);

        router.replace(`/dashboard/${slug}/clients`);
      }
    });
  }

  if (confirming) {
    return (
      <div className="client-confirmation">
        <p className="client-confirmation__message">
          {archived
            ? "Restore this client to your active directory?"
            : "Archive this client? Their historical records will be preserved."}
        </p>

        <div className="client-confirmation__actions">
          <button
            type="button"
            className="button button--secondary"
            disabled={isPending}
            onClick={() => setConfirming(false)}
          >
            Cancel
          </button>

          <button
            type="button"
            className={`button ${
              archived
                ? "button--primary"
                : "button--danger"
            }`}
            disabled={isPending}
            onClick={handleConfirm}
          >
            {isPending && (
              <LoaderCircle
                size={16}
                className="button__spinner"
                aria-hidden="true"
              />
            )}

            {isPending
              ? "Processing..."
              : archived
                ? "Confirm restore"
                : "Confirm archive"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      className={`button ${
        archived
          ? "button--secondary"
          : "button--danger"
      }`}
      onClick={() => setConfirming(true)}
    >
      {archived ? (
        <ArchiveRestore size={18} aria-hidden="true" />
      ) : (
        <Archive size={18} aria-hidden="true" />
      )}

      {archived ? "Restore client" : "Archive client"}
    </button>
  );
}