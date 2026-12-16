import { describe, expect, it } from "vitest";

import {
  resolveCurrency,
  getMonthWindow,
  buildMonthlySeries,
  summarizeAging,
  calculateShare,
} from "./calculations";

describe("Financial reporting calculations", () => {
  it("accepts a supported requested currency", () => {
    expect(resolveCurrency("USD", "NGN")).toBe("USD");
  });

  it("falls back to the workspace currency", () => {
    expect(resolveCurrency("INVALID", "GBP")).toBe("GBP");
  });

  it("rejects repeated currency search parameters", () => {
    expect(
      resolveCurrency(["USD", "EUR"], "NGN"),
    ).toBe("NGN");
  });

  it("handles a month window crossing calendar years", () => {
    const now = new Date("2026-02-15T12:00:00Z");

    const result = getMonthWindow(now);

    expect(result.start).toBe("2025-09-01");
    expect(result.end).toBe("2026-03-01");
    expect(result.periods).toHaveLength(6);
  });

  it("fills months with no payments using zero", () => {
    const series = buildMonthlySeries(
      [
        {
          month: "2026-02",
          amountMinor: "4000000",
        },
      ],
      new Date("2026-02-15T12:00:00Z"),
    );

    expect(series).toHaveLength(6);
    expect(series[0].amountMinor).toBe("0");
    expect(series[5].amountMinor).toBe("4000000");
  });

  it("excludes current receivables from overdue totals", () => {
    const result = summarizeAging([
      {
        bucket: "current",
        count: "1",
        amountMinor: "72000000",
      },
      {
        bucket: "1-30",
        count: "1",
        amountMinor: "7500000",
      },
      {
        bucket: "31-60",
        count: "1",
        amountMinor: "3000000",
      },
      {
        bucket: "61-plus",
        count: "1",
        amountMinor: "1500000",
      },
    ]);

    expect(result.outstandingMinor).toBe(
      BigInt("84000000"),
    );

    expect(result.overdueMinor).toBe(
      BigInt("12000000"),
    );
  });

  it("preserves exact totals above safe integer limits", () => {
    const result = summarizeAging([
      {
        bucket: "current",
        count: "1",
        amountMinor: "9007199254740993",
      },
      {
        bucket: "1-30",
        count: "1",
        amountMinor: "7",
      },
    ]);

    expect(result.outstandingMinor).toBe(
      BigInt("9007199254741000"),
    );
  });

  it("returns empty aging buckets for a new workspace", () => {
    const result = summarizeAging([]);

    expect(result.buckets).toHaveLength(4);
    expect(result.outstandingMinor).toBe(BigInt(0));
    expect(result.overdueMinor).toBe(BigInt(0));
  });

  it("calculates an accurate percentage share", () => {
    expect(
      calculateShare(BigInt(25), BigInt(100)),
    ).toBe(25);
  });

  it("handles an empty balance without dividing by zero", () => {
    expect(
      calculateShare(BigInt(0), BigInt(0)),
    ).toBe(0);
  });
});