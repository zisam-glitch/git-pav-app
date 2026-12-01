import { brushingWeekStart, currentWeek, emptyWeek, logSession } from "../lib/brushing-week";

// Pure helpers behind the patient's "Brushing this week": UK weeks start on
// Monday (Europe/London) and a repeat log for a session changes nothing.
describe("brushing week", () => {
  const monday = (iso: string) => brushingWeekStart(new Date(iso)).toISOString().slice(0, 10);

  it("starts the week on the UK Monday", () => {
    expect(monday("2026-12-02T12:00:00Z")).toBe("2026-11-30"); // Wednesday
    expect(monday("2026-11-30T00:00:00Z")).toBe("2026-11-30"); // Monday midnight (GMT)
    expect(monday("2026-12-06T23:59:00Z")).toBe("2026-11-30"); // Sunday night
  });

  it("uses UK time, not UTC, around midnight in summer time", () => {
    // 23:30 UTC on Sunday 5 July 2026 is 00:30 on Monday 6 July in London.
    expect(monday("2026-07-05T23:30:00Z")).toBe("2026-07-06");
    expect(monday("2026-07-05T22:30:00Z")).toBe("2026-06-29");
  });

  it("reads an earlier or unknown week as empty", () => {
    const now = new Date("2026-12-02T12:00:00Z");
    const logged = logSession(emptyWeek(), "Mon", "am", 120)!;
    expect(currentWeek(logged, brushingWeekStart(now), now)).toEqual(logged);
    expect(currentWeek(logged, new Date("2026-11-23T00:00:00Z"), now)).toEqual(emptyWeek());
    expect(currentWeek(logged, null, now)).toEqual(emptyWeek());
    expect(currentWeek(null, brushingWeekStart(now), now)).toEqual(emptyWeek());
  });

  it("logs each session once and caps a day's seconds", () => {
    const am = logSession(emptyWeek(), "Tue", "am", 200)!;
    expect(am.find((d) => d.day === "Tue")).toEqual({ day: "Tue", am: true, pm: false, durationSec: 200 });
    expect(logSession(am, "Tue", "am", 200)).toBeNull();
    const pm = logSession(am, "Tue", "pm", 200)!;
    expect(pm.find((d) => d.day === "Tue")).toEqual({ day: "Tue", am: true, pm: true, durationSec: 300 });
    expect(pm.filter((d) => d.day !== "Tue")).toEqual(emptyWeek().filter((d) => d.day !== "Tue"));
  });
});
