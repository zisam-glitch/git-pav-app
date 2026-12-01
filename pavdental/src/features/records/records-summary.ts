/**
 * Plain-language row summaries for the Records hub. They only restate what the
 * chart and insights responses contain: an unloaded or failed request never
 * becomes "nothing recorded", and a filled or crowned tooth is a recorded
 * finding, not an "issue".
 */

interface ToothLike {
  surfaces?: Record<string, string | null | undefined> | null;
}

interface QueryLike<T> {
  data: T | undefined;
  isLoading?: boolean;
  isError?: boolean;
}

export type ChartState = "loading" | "error" | "empty" | "charted";

export function chartState(query: QueryLike<unknown>): ChartState {
  if (Array.isArray(query.data)) return query.data.length ? "charted" : "empty";
  if (query.isError) return "error";
  return "loading";
}

export function toothChartSummary(query: QueryLike<unknown>): string {
  const state = chartState(query);
  if (state === "loading") return "Loading your chart";
  if (state === "error") return "Your chart summary is unavailable";
  if (state === "empty") return "Added after your first check-up";
  const teeth = query.data as ToothLike[];
  const withFindings = teeth.filter((t) =>
    Object.values(t.surfaces ?? {}).some((c) => c && c !== "healthy"),
  ).length;
  const charted = `${teeth.length} ${teeth.length === 1 ? "tooth" : "teeth"} charted`;
  return withFindings
    ? `${charted} · ${withFindings} with findings`
    : `${charted} · no findings recorded`;
}

export function recallSummary(query: QueryLike<{ recallDaysRemaining?: unknown } | null>): string {
  const days = query.data?.recallDaysRemaining;
  if (typeof days !== "number" || !Number.isFinite(days)) return "Brushing log and recall reminders";
  if (days <= 0) return "Your check-up is due";
  if (days < 60) return `Next check-up due in ${Math.ceil(days)} ${Math.ceil(days) === 1 ? "day" : "days"}`;
  return `Next check-up due in about ${Math.round(days / 30)} months`;
}
