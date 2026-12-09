import "server-only";

import { createHash, randomBytes } from "node:crypto";

export function createPaymentToken() {
  return randomBytes(32).toString("hex");
}

export function isValidPaymentToken(
  token: unknown,
): token is string {
  return (
    typeof token === "string" &&
    /^[a-f0-9]{64}$/.test(token)
  );
}

export function hashPaymentToken(token: string) {
  return createHash("sha256")
    .update(token)
    .digest("hex");
}

export function createPaymentReference() {
  return `iflow-${randomBytes(24).toString("hex")}`;
}

export function isValidPaymentReference(
  reference: unknown,
): reference is string {
  return (
    typeof reference === "string" &&
    /^iflow-[a-f0-9]{48}$/.test(reference)
  );
}

export function getAppUrl() {
  const configuredUrl = process.env.APP_URL;

  if (!configuredUrl) {
    throw new Error("APP_URL is not configured.");
  }

  const url = new URL(configuredUrl);

  const localDevelopment =
    url.protocol === "http:" &&
    ["localhost", "127.0.0.1"].includes(url.hostname);

  if (
    (!localDevelopment && url.protocol !== "https:") ||
    url.username ||
    url.password
  ) {
    throw new Error("Invalid application URL.");
  }

  return url.origin;
}