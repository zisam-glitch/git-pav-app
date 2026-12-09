import { dateOnly, londonDate, weekdayOf } from "./availability";

// The patient's "Brushing this week" is one UK week, Monday to Sunday
// (Europe/London). Entries are stored with the Monday they belong to and read
// as empty once that week is over.

export const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export type WeekDay = (typeof WEEK_DAYS)[number];
export type BrushingSession = "am" | "pm";
export type BrushingEntry = { day: string; am: boolean; pm: boolean; durationSec: number };

/** Most seconds one day can show, across both sessions. */
export const MAX_DAILY_BRUSHING_SEC = 300;

export function emptyWeek(): BrushingEntry[] {
  return WEEK_DAYS.map((day) => ({ day, am: false, pm: false, durationSec: 0 }));
}

/** Midnight UTC of the Monday (UK calendar) of the week `now` falls in. */
export function brushingWeekStart(now: Date): Date {
  const today = londonDate(now);
  const daysSinceMonday = (weekdayOf(today) + 6) % 7;
  return new Date(dateOnly(today).getTime() - daysSinceMonday * 86400000);
}

/**
 * The stored week as it should read at `now`: the stored entries when they
 * belong to the current UK week, otherwise an empty week. Rows from before the
 * week was stored (`weekOf` null) count as a past week.
 */
export function currentWeek(stored: unknown, weekOf: Date | null, now: Date): BrushingEntry[] {
  if (!weekOf || weekOf.getTime() !== brushingWeekStart(now).getTime() || !Array.isArray(stored)) {
    return emptyWeek();
  }
  return stored as BrushingEntry[];
}

/**
 * Applies one logged session to a week. Returns null when that day's session
 * is already logged, so a repeat post changes nothing.
 */
export function logSession(
  week: BrushingEntry[],
  day: WeekDay,
  session: BrushingSession,
  durationSec: number
): BrushingEntry[] | null {
  const entry = week.find((e) => e.day === day);
  if (!entry || entry[session]) return null;
  return week.map((e) =>
    e === entry
      ? { ...e, [session]: true, durationSec: Math.min(MAX_DAILY_BRUSHING_SEC, e.durationSec + durationSec) }
      : e
  );
}
