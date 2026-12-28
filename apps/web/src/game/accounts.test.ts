import { describe, expect, it } from "vitest";
import { daysSince, lastSync, type Account } from "./accounts";
import { RECORDS_VERSION, type Records } from "./inaturalist";

const HOUR = 3_600_000;
const account: Account = { login: "someone", icon: null, records: null };
const records = { version: RECORDS_VERSION, finds: [], others: [], changed: null, readAt: 1000 } satisfies Records;

describe("the time since the last synchronisation", () => {
  it("counts whole days", () => {
    expect(daysSince(0, 24 * HOUR - 1)).toBe(0);
    expect(daysSince(0, 24 * HOUR)).toBe(1);
    expect(daysSince(0, 16 * 24 * HOUR + 5 * HOUR)).toBe(16);
  });

  it("never runs backwards", () => {
    expect(daysSince(48 * HOUR, 0)).toBe(0);
  });

  it("is unknown for an account that was never read", () => {
    expect(lastSync(account)).toBeNull();
  });

  it("falls back to the last full reading for copies of earlier versions", () => {
    expect(lastSync({ ...account, records: records })).toBe(1000);
    expect(lastSync({ ...account, records: records, syncedAt: 5000 })).toBe(5000);
  });
});
