import Link from "next/link";

import {
  ShieldAlert,
  ArrowLeft,
} from "lucide-react";

export default function WorkspaceNotFound() {
  return (
    <main className="workspace-not-found">
      <div className="workspace-not-found__content">
        <div className="workspace-not-found__icon">
          <ShieldAlert size={36} aria-hidden="true" />
        </div>

        <span className="workspace-not-found__eyebrow">
          Workspace unavailable
        </span>

        <h1 className="workspace-not-found__title">
          This workspace isn&apos;t available.
        </h1>

        <p className="workspace-not-found__description">
          The workspace may not exist, or you may not
          have permission to access it.
        </p>

        <Link
          href="/dashboard"
          className="button button--primary"
        >
          <ArrowLeft size={18} aria-hidden="true" />

          Return to your workspace
        </Link>
      </div>
    </main>
  );
}