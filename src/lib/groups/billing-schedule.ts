export type GroupBillingSchedule =
  | { frequency: "NONE" }
  | { frequency: "DAILY" }
  | { frequency: "WEEKLY"; weekdays: number[] }
  | { frequency: "CUSTOM_WEEKLY"; weekdays: number[] }
  | { frequency: "MONTHLY"; dayOfMonth: number };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseBillingSchedule(value: unknown): GroupBillingSchedule | null {
  if (!isRecord(value) || typeof value.frequency !== "string") return null;

  if (value.frequency === "NONE") {
    return { frequency: "NONE" };
  }
  if (value.frequency === "DAILY") {
    return { frequency: value.frequency };
  }

  if (value.frequency === "WEEKLY" || value.frequency === "CUSTOM_WEEKLY") {
    if (!Array.isArray(value.weekdays)) return null;
    const weekdays: number[] = [];
    for (const day of value.weekdays) {
      if (typeof day !== "number" || !Number.isInteger(day) || day < 1 || day > 7) return null;
      weekdays.push(day);
    }
    if (new Set(weekdays).size !== weekdays.length) return null;
    if (value.frequency === "WEEKLY" && weekdays.length !== 1) return null;
    if (value.frequency === "CUSTOM_WEEKLY" && (weekdays.length < 2 || weekdays.length > 3)) {
      return null;
    }
    return { frequency: value.frequency, weekdays };
  }

  if (value.frequency === "MONTHLY") {
    const dayOfMonth = value.dayOfMonth;
    if (!Number.isInteger(dayOfMonth) || Number(dayOfMonth) < 1 || Number(dayOfMonth) > 31) {
      return null;
    }
    return { frequency: "MONTHLY", dayOfMonth: Number(dayOfMonth) };
  }

  return null;
}

export function getJakartaDateParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    isoDate: `${values.year}-${values.month}-${values.day}`,
  };
}

export function isBillingDueOn(schedule: GroupBillingSchedule, isoDate: string) {
  if (schedule.frequency === "NONE") return false;
  if (schedule.frequency === "DAILY") return true;

  const date = new Date(`${isoDate}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return false;

  if (schedule.frequency === "WEEKLY" || schedule.frequency === "CUSTOM_WEEKLY") {
    const weekday = date.getUTCDay() || 7;
    return schedule.weekdays.includes(weekday);
  }

  const lastDayOfMonth = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  return date.getUTCDate() === Math.min(schedule.dayOfMonth, lastDayOfMonth);
}
