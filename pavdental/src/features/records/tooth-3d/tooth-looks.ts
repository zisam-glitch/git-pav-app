import { toothModelColors } from "@/theme";
import type { ChartTooth } from "../tooth-chart";
import type { ToothCondition } from "../records-types";
import { SURFACES, type RendererColors, type ToothLook } from "./jaw-renderer";
import { hexToRgb, type Vec3 } from "./mat";

// How the recorded chart is painted on the 3D model. Like the chart itself,
// it only restates the record: a tooth with no record is dim, never the bright
// green of a sound tooth.

const ENAMEL = hexToRgb(toothModelColors.enamel);
const UNRECORDED = hexToRgb(toothModelColors.unrecorded);
const DECAY = hexToRgb(toothModelColors.decay);
const TREATED = hexToRgb(toothModelColors.treated);

export const MODEL_COLORS: RendererColors = {
  background: hexToRgb(toothModelColors.stage),
  bone: hexToRgb(toothModelColors.bone),
  root: hexToRgb(toothModelColors.root),
  highlight: hexToRgb(toothModelColors.selected),
  grid: hexToRgb(toothModelColors.stageGrid),
  ink: hexToRgb(toothModelColors.ink),
};

function tint(condition: ToothCondition | undefined): Vec3 | null {
  if (condition === "decay") return DECAY;
  if (condition === "filling" || condition === "crown") return TREATED;
  return null;
}

/** One look per tooth, in stored Universal order (index 0 is tooth 1). */
export function toothLooks(chart: ChartTooth[]): ToothLook[] {
  return chart.map((tooth) => {
    const none = SURFACES.map(() => null);
    if (tooth.condition === "unrecorded") return { base: UNRECORDED, gloss: 0.2, ghost: false, surfaces: none };
    if (tooth.condition === "missing") return { base: UNRECORDED, gloss: 0.2, ghost: true, surfaces: none };
    const recorded = new Map(tooth.surfaces);
    // A whole-tooth record with no surfaces (or a crown) colours every surface.
    const whole = tooth.surfaces.length === 0 || tooth.condition === "crown" ? tint(tooth.condition) : null;
    return {
      base: ENAMEL,
      gloss: 1,
      ghost: false,
      surfaces: SURFACES.map((surface) => whole ?? tint(recorded.get(surface))),
    };
  });
}
