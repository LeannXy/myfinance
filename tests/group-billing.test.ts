import { describe, expect, it } from "vitest";
import {
  getJakartaDateParts,
  isBillingDueOn,
  parseBillingSchedule,
} from "@/lib/groups/billing-schedule";

describe("shared group billing schedules", () => {
  it("validates weekly and custom multi-day schedules", () => {
    expect(parseBillingSchedule({ frequency: "WEEKLY", weekdays: [1] })).toEqual({
      frequency: "WEEKLY",
      weekdays: [1],
    });
    expect(parseBillingSchedule({ frequency: "CUSTOM_WEEKLY", weekdays: [1, 4, 6] })).toEqual({
      frequency: "CUSTOM_WEEKLY",
      weekdays: [1, 4, 6],
    });
    expect(parseBillingSchedule({ frequency: "WEEKLY", weekdays: [1, 4] })).toBeNull();
    expect(parseBillingSchedule({ frequency: "CUSTOM_WEEKLY", weekdays: [1] })).toBeNull();
    expect(parseBillingSchedule({ frequency: "MONTHLY", dayOfMonth: 32 })).toBeNull();
  });

  it("matches daily, weekly, custom, and clamped monthly due dates", () => {
    expect(isBillingDueOn({ frequency: "NONE" }, "2026-12-18")).toBe(false);
    expect(isBillingDueOn({ frequency: "DAILY" }, "2026-12-18")).toBe(true);
    expect(isBillingDueOn({ frequency: "WEEKLY", weekdays: [5] }, "2026-12-18")).toBe(true);
    expect(isBillingDueOn({ frequency: "CUSTOM_WEEKLY", weekdays: [1, 4] }, "2026-12-18")).toBe(false);
    expect(isBillingDueOn({ frequency: "MONTHLY", dayOfMonth: 31 }, "2026-02-28")).toBe(true);
    expect(isBillingDueOn({ frequency: "MONTHLY", dayOfMonth: 31 }, "2026-02-27")).toBe(false);
  });

  it("uses Jakarta local dates when UTC has already crossed midnight", () => {
    expect(getJakartaDateParts(new Date("2026-12-18T17:30:00.000Z"))).toMatchObject({
      isoDate: "2026-12-19",
      year: 2026,
      month: 12,
      day: 19,
    });
  });
});
