import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { auth, currentUser } from "@clerk/nextjs/server";

import { prisma } from "@/lib/prisma";

export const requireUser = cache(async () => {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  const existingUser = await prisma.user.findUnique({
    where: {
      clerkId: userId,
    },
  });

  if (existingUser) {
    return existingUser;
  }

  const clerkUser = await currentUser();

  if (!clerkUser || clerkUser.id !== userId) {
    throw new Error("Unable to retrieve authenticated user.");
  }

  const primaryEmail = clerkUser.primaryEmailAddress;

  if (
    !primaryEmail ||
    primaryEmail.verification?.status !== "verified"
  ) {
    throw new Error("A verified email address is required.");
  }

  const userData = {
    email: primaryEmail.emailAddress,
    firstName: clerkUser.firstName,
    lastName: clerkUser.lastName,
    imageUrl: clerkUser.imageUrl,
  };

  return prisma.user.upsert({
    where: {
      clerkId: userId,
    },
    update: userData,
    create: {
      clerkId: userId,
      ...userData,
    },
  });
});