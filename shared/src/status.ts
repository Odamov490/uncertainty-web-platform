/** Shared rules for due dates, so the server job, the API and the screens always agree. */

export type DueState = "ACTIVE" | "DUE_SOON" | "EXPIRED";

const DAY = 86400000;
const startOfDay = (d: Date) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());

/** Whole days until the date; 0 = the last valid day, negative = overdue. */
export function daysLeft(due: Date | string, now: Date = new Date()): number {
  return Math.round((startOfDay(new Date(due)) - startOfDay(now)) / DAY);
}

/** State by the nearest of several due dates; empty dates are ignored. */
export function dueState(
  dates: Array<Date | string | null | undefined>,
  reminderDays: number[] = [30, 7],
  now: Date = new Date()
): DueState {
  const left = dates.filter((d): d is Date | string => Boolean(d)).map((d) => daysLeft(d, now));
  if (!left.length) return "ACTIVE";
  const min = Math.min(...left);
  if (min < 0) return "EXPIRED";
  return min <= Math.max(0, ...reminderDays) ? "DUE_SOON" : "ACTIVE";
}

export function addDays(date: Date | string, days: number): Date {
  return new Date(new Date(date).getTime() + days * DAY);
}
