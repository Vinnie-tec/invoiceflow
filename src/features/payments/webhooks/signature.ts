import {
  createHmac,
  timingSafeEqual,
} from "node:crypto";

const TOLERANCE_SECONDS = 300;

export function verifyPaystackSignature(
  rawBody: Buffer,
  header: string | null,
  secrets: readonly string[],
  now = Math.floor(Date.now() / 1000),
): boolean {
  if (!header || secrets.length === 0) {
    return false;
  }

  let timestamp: string | undefined;

  const signatures: string[] = [];

  for (const part of header.split(",")) {
    const separator = part.indexOf("=");

    if (separator === -1) continue;

    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();

    if (key === "t") {
      if (
        timestamp !== undefined ||
        !/^\d+$/.test(value)
      ) {
        return false;
      }

      timestamp = value;
    }

    if (key === "v1") {
      const colon = value.indexOf(":");

      if (colon === -1) continue;

      const keyId = value.slice(0, colon);
      const signature = value.slice(colon + 1);

      if (
        keyId.startsWith("whk_") &&
        /^[a-f0-9]{128}$/.test(signature)
      ) {
        signatures.push(signature);
      }
    }
  }

  if (!timestamp || signatures.length === 0) {
    return false;
  }

  const signedAt = Number(timestamp);

  if (
    !Number.isSafeInteger(signedAt) ||
    Math.abs(now - signedAt) > TOLERANCE_SECONDS
  ) {
    return false;
  }

  for (const secret of secrets) {
    if (!secret.startsWith("whsec_")) continue;

    const expected = createHmac("sha512", secret)
      .update(`${timestamp}.`)
      .update(rawBody)
      .digest();

    for (const signature of signatures) {
      const received = Buffer.from(signature, "hex");

      if (timingSafeEqual(expected, received)) {
        return true;
      }
    }
  }

  return false;
}