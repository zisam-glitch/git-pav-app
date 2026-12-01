import type { ToothCondition, ToothRecord } from "./records-types";
import { universalToFdi } from "./tooth-number";

/**
 * Patient tooth chart model. Every value here restates the recorded
 * odontogram: a tooth without a record is "Not recorded", never "Sound".
 */

export type ChartCondition = ToothCondition | "unrecorded";

export interface ChartTooth {
  toothNumber: number; // stored Universal number
  condition: ChartCondition;
  surfaces: [string, ToothCondition][];
  notes?: string;
  updatedAt?: string;
}

export const CONDITION_LABEL: Record<ChartCondition, string> = {
  healthy: "Sound",
  decay: "Decay recorded",
  filling: "Filling",
  crown: "Crown",
  missing: "Missing",
  unrecorded: "Not recorded",
};

export const SURFACE_LABEL: Record<string, string> = {
  occlusal: "Occlusal (biting)",
  mesial: "Mesial (front)",
  distal: "Distal (rear)",
  buccal: "Buccal (cheek)",
  lingual: "Lingual (tongue)",
};

const CONDITIONS: readonly ToothCondition[] = ["healthy", "decay", "filling", "crown", "missing"];
// Most important first: a tooth with decay on one surface and a filling on another reads as decay.
const PRIORITY: readonly ToothCondition[] = ["decay", "missing", "crown", "filling", "healthy"];

type RawTooth = Partial<ToothRecord> & { number?: number; condition?: string | null; notes?: string | null };

function normaliseCondition(value: unknown): ToothCondition | null {
  if (value === "filled") return "filling";
  return CONDITIONS.includes(value as ToothCondition) ? (value as ToothCondition) : null;
}

/** All 32 positions, merged with whatever the server recorded. */
export function buildChart(data: unknown): ChartTooth[] {
  const list: RawTooth[] = Array.isArray(data)
    ? data
    : Array.isArray((data as { teeth?: unknown })?.teeth)
      ? (data as { teeth: RawTooth[] }).teeth
      : [];
  return Array.from({ length: 32 }, (_, i) => {
    const toothNumber = i + 1;
    const match = list.find((t) => Number(t.toothNumber ?? t.number) === toothNumber);
    if (!match) return { toothNumber, condition: "unrecorded", surfaces: [] };
    const surfaces = Object.entries(match.surfaces ?? {})
      .map(([s, c]) => [s, normaliseCondition(c)] as const)
      .filter((e): e is [string, ToothCondition] => e[1] !== null);
    const whole = normaliseCondition(match.condition);
    const recorded = surfaces.length ? surfaces.map(([, c]) => c) : whole ? [whole] : [];
    const condition = PRIORITY.find((c) => recorded.includes(c)) ?? (recorded.length ? "healthy" : "unrecorded");
    return {
      toothNumber,
      condition,
      surfaces,
      notes: match.notes?.trim() || undefined,
      updatedAt: match.updatedAt,
    };
  });
}

const TYPES = ["", "central incisor", "lateral incisor", "canine", "first premolar", "second premolar", "first molar", "second molar", "third molar"];

/** "Upper right third molar" for a stored Universal number. */
export function toothName(universal: number): string {
  const fdi = universalToFdi(universal);
  if (!fdi) return "Tooth";
  const quadrant = Math.floor(fdi / 10);
  const arch = quadrant <= 2 ? "Upper" : "Lower";
  const side = quadrant === 1 || quadrant === 4 ? "right" : "left";
  return `${arch} ${side} ${TYPES[fdi % 10]}`;
}

/** Teeth with something other than a sound record, in chart reading order. */
export function findings(chart: ChartTooth[], order: readonly number[]): ChartTooth[] {
  return order
    .map((n) => chart.find((t) => t.toothNumber === n))
    .filter((t): t is ChartTooth => !!t && t.condition !== "healthy" && t.condition !== "unrecorded");
}

/** One line under a findings row: condition plus the surfaces it was recorded on. */
export function findingDetail(tooth: ChartTooth): string {
  const where = tooth.surfaces
    .filter(([, c]) => c === tooth.condition)
    .map(([s]) => (SURFACE_LABEL[s] ?? s).toLowerCase());
  const label = CONDITION_LABEL[tooth.condition];
  return where.length && where.length < 5 ? `${label} · ${where.join(", ")}` : label;
}

/** The most recent update across recorded teeth, or null. */
export function lastUpdated(chart: ChartTooth[]): Date | null {
  const times = chart.map((t) => Date.parse(t.updatedAt ?? "")).filter((n) => Number.isFinite(n) && n > 0);
  return times.length ? new Date(Math.max(...times)) : null;
}
