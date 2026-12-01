import { ukHour } from "../booking/uk-time";

export type Weekday = "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";

/**
 * The brushing session to log right now: today's weekday and morning or
 * evening, both in UK time (the server files the entry under that day).
 */
export function currentBrushingSlot(now = new Date()): { day: Weekday; session: "am" | "pm" } {
  const day = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "Europe/London" }).format(now) as Weekday;
  return { day, session: ukHour(now) < 12 ? "am" : "pm" };
}

export interface BrushingDay {
  day: string;
  am: boolean;
  pm: boolean;
  durationSec: number;
}

/** The week's brushing log as the server stores it (always seven entries once a patient has a record). */
export function weeklyBrushing(data: unknown): BrushingDay[] {
  const raw = (data as { weeklyBrushing?: unknown })?.weeklyBrushing;
  if (!Array.isArray(raw)) return [];
  return raw.map((m: Record<string, unknown>) => ({
    day: String(m.day ?? m.dayLabel ?? ""),
    am: Boolean(m.am ?? m.brushedMorning),
    pm: Boolean(m.pm ?? m.brushedEvening),
    durationSec: Number(m.durationSec) || 0,
  }));
}

/** How many morning and evening sessions are logged, out of how many. */
export function sessionsLogged(week: BrushingDay[]): { logged: number; possible: number } {
  return { logged: week.reduce((n, d) => n + (d.am ? 1 : 0) + (d.pm ? 1 : 0), 0), possible: week.length * 2 };
}

/** Whether this session is already in the log, so the app doesn't offer to log it twice. */
export function isSlotLogged(week: BrushingDay[], slot: { day: Weekday; session: "am" | "pm" }): boolean {
  return Boolean(week.find((d) => d.day === slot.day)?.[slot.session]);
}
