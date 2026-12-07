"use server";

import { revalidatePath } from "next/cache";

import { Prisma } from "@/generated/prisma/client";

import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth/current-user";

import { createOrganizationSchema } from "./schemas";

import type {
  OrganizationActionState,
} from "./types";

export async function createOrganization(
  formData: FormData,
): Promise<OrganizationActionState> {
  const user = await requireUser();

  const validated = createOrganizationSchema.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug"),
    defaultCurrency: formData.get("defaultCurrency"),
  });

  if (!validated.success) {
    return {
      status: "error",
      message:
        validated.error.issues[0]?.message ??
        "Please check your workspace details.",
    };
  }

  const { name, slug, defaultCurrency } = validated.data;

  let organization: { slug: string };

  try {
    organization = await prisma.organization.create({
      data: {
        name,
        slug,
        defaultCurrency,

        memberships: {
          create: {
            userId: user.id,
            role: "OWNER",
          },
        },
      },

      select: {
        slug: true,
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        status: "error",
        message:
          "This workspace URL is already taken. Please choose another.",
      };
    }

    console.error("Organization creation failed:", error);

    return {
      status: "error",
      message:
        "Unable to create your workspace. Please try again.",
    };
  }

  revalidatePath("/dashboard");

  return {
    status: "success",
    message: "Your workspace has been created successfully.",
    slug: organization.slug,
  };
}