"use server";

import { createHash } from "node:crypto";

import { currentUser } from "@clerk/nextjs/server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth/current-user";
import { runSerializable } from "@/lib/db/serializable";

import {
  AdminRuleError,
  type AdminResult,
} from "./types";

export async function acceptInvitation(
  token: string,
  _formData: FormData,
): Promise<AdminResult> {
  if (
    typeof token !== "string" ||
    !/^[a-f0-9]{64}$/.test(token)
  ) {
    return {
      status: "error",
      message: "Invalid invitation.",
    };
  }

  const user = await requireUser();

  // Do not trust the previously synchronized local email.
  const clerkUser = await currentUser();

  const primaryEmail = clerkUser?.primaryEmailAddress;

  if (
    !clerkUser ||
    clerkUser.id !== user.clerkId ||
    primaryEmail?.verification?.status !== "verified"
  ) {
    return {
      status: "error",
      message: "A verified email address is required.",
    };
  }

  const email = primaryEmail.emailAddress.toLowerCase();

  const tokenHash = createHash("sha256")
    .update(token)
    .digest("hex");

  try {
    const slug = await runSerializable(async (tx) => {
      const invitation = await tx.organizationInvitation.findFirst({
        where: {
          tokenHash,
          email,
          status: "PENDING",

          expiresAt: {
            gt: new Date(),
          },

          role: {
            in: ["ACCOUNTANT", "VIEWER"],
          },
        },

        include: {
          organization: {
            select: {
              slug: true,
            },
          },
        },
      });

      if (!invitation) {
        throw new AdminRuleError(
          "This invitation is unavailable or does not match your verified email.",
        );
      }

      const membership = await tx.membership.findUnique({
        where: {
          userId_organizationId: {
            userId: user.id,
            organizationId: invitation.organizationId,
          },
        },
      });

      if (membership) {
        throw new AdminRuleError(
          "You are already a member of this workspace.",
        );
      }

      const claimed = await tx.organizationInvitation.updateMany({
        where: {
          id: invitation.id,
          tokenHash,
          status: "PENDING",

          expiresAt: {
            gt: new Date(),
          },
        },

        data: {
          status: "ACCEPTED",
          acceptedAt: new Date(),
        },
      });

      if (claimed.count !== 1) {
        throw new AdminRuleError(
          "This invitation has already been used or replaced.",
        );
      }

      await tx.user.update({
        where: { id: user.id },
        data: { email },
      });

      const created = await tx.membership.create({
        data: {
          userId: user.id,
          organizationId: invitation.organizationId,
          role: invitation.role,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId: invitation.organizationId,
          actorUserId: user.id,

          action: "MEMBER_JOINED",
          entityType: "Membership",
          entityId: created.id,

          metadata: {
            invitationId: invitation.id,
            role: invitation.role,
          },
        },
      });

      return invitation.organization.slug;
    });

    const destination = `/dashboard/${slug}`;

    revalidatePath("/dashboard");
    revalidatePath(destination, "layout");

    return {
      status: "success",
      message: "Welcome to your new workspace.",
      destination,
    };
  } catch (error) {
    return {
      status: "error",

      message:
        error instanceof AdminRuleError
          ? error.message
          : "Unable to accept the invitation.",
    };
  }
}