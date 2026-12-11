import { createHmac } from "node:crypto";

import {
  describe,
  expect,
  it,
} from "vitest";

import {
  verifyPaystackSignature,
} from "./signature";

const secret = "whsec_test_invoiceflow";
const timestamp = 1800000000;

const body = Buffer.from(
  '{"event":"charge.success","data":{"amount":4000000}}',
);

function createHeader(
  payload: Buffer,
  signingSecret = secret,
  signedAt = timestamp,
) {
  const signature = createHmac("sha512", signingSecret)
    .update(`${signedAt}.`)
    .update(payload)
    .digest("hex");

  return `t=${signedAt},v1=whk_test:${signature}`;
}

describe("Paystack webhook signature verification", () => {
  it("accepts a correctly signed request", () => {
    expect(
      verifyPaystackSignature(
        body,
        createHeader(body),
        [secret],
        timestamp,
      ),
    ).toBe(true);
  });

  it("rejects requests without a signature", () => {
    expect(
      verifyPaystackSignature(
        body,
        null,
        [secret],
        timestamp,
      ),
    ).toBe(false);
  });

  it("rejects an incorrect signing secret", () => {
    expect(
      verifyPaystackSignature(
        body,
        createHeader(body),
        ["whsec_wrong_secret"],
        timestamp,
      ),
    ).toBe(false);
  });

  it("rejects a modified request body", () => {
    const modifiedBody = Buffer.from(
      '{"event":"charge.success","data":{"amount":9000000}}',
    );

    expect(
      verifyPaystackSignature(
        modifiedBody,
        createHeader(body),
        [secret],
        timestamp,
      ),
    ).toBe(false);
  });

  it("rejects expired signatures", () => {
    expect(
      verifyPaystackSignature(
        body,
        createHeader(body),
        [secret],
        timestamp + 301,
      ),
    ).toBe(false);
  });

  it("rejects timestamps too far in the future", () => {
    expect(
      verifyPaystackSignature(
        body,
        createHeader(body),
        [secret],
        timestamp - 301,
      ),
    ).toBe(false);
  });

  it("rejects malformed signatures safely", () => {
    expect(
      verifyPaystackSignature(
        body,
        `t=${timestamp},v1=whk_test:invalid`,
        [secret],
        timestamp,
      ),
    ).toBe(false);
  });

  it("supports signing secret rotation", () => {
    expect(
      verifyPaystackSignature(
        body,
        createHeader(body),
        ["whsec_old_secret", secret],
        timestamp,
      ),
    ).toBe(true);
  });

  it("rejects duplicate timestamp fields", () => {
    expect(
      verifyPaystackSignature(
        body,
        `${createHeader(body)},t=${timestamp}`,
        [secret],
        timestamp,
      ),
    ).toBe(false);
  });
});