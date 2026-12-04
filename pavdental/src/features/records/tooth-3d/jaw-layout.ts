import {
  fromBasis, invertAffine, multiply, rotationX, transformDir, transformPoint, translation, det3, normalize,
  type Mat4, type Vec3,
} from "./mat";
import { JAW_HINGE, TOOTH_PLACEMENTS } from "./tooth-model-data";
import { CROWN_CENTRE, TOOTH_SPECS, buildBoneMesh, type Arch, type MeshData, type ToothSpec } from "./tooth-mesh";

// Where each of the 32 teeth sits, taken from the model (see tooth-model-data.ts).
// The model faces the viewer as a dentist faces a patient: the patient's right
// is on the left (-x), up is +y and the front teeth point towards the viewer
// (+z). Units are millimetres. The lower jaw, with its teeth, turns about a
// hinge at the jaw joints to open the mouth.

export interface ToothPlacement {
  /** Stored Universal number, 1 to 32. */
  universal: number;
  arch: Arch;
  /** 1 central incisor to 8 third molar. */
  type: number;
  spec: ToothSpec;
  /** Placement with the mouth closed. */
  closed: Mat4;
  model: Mat4;
  inverse: Mat4;
  /** True when the placement mirrors the mesh. */
  mirrored: boolean;
  /** Middle of the crown, in the model's space. */
  crownCentre: Vec3;
  /** Middle of the whole tooth, roots included. */
  centre: Vec3;
  /** Unit vector pointing out of the mouth through this tooth. */
  outward: Vec3;
}

export interface Jaw {
  teeth: ToothPlacement[];
  bones: { arch: Arch; mesh: MeshData; model: Mat4 }[];
  /** How far the mouth is open, in degrees. */
  open: number;
}

/** The mouth opens from closed to this many degrees. */
export const MAX_OPEN = 30;
/** How far open the mouth starts. */
export const REST_OPEN = 15;

/** The lower jaw's swing about its hinge for a mouth open by `degrees`. */
function hinge(degrees: number): Mat4 {
  const h: Vec3 = [JAW_HINGE[0], JAW_HINGE[1], JAW_HINGE[2]];
  return multiply(translation(h), multiply(rotationX((degrees * Math.PI) / 180), translation([-h[0], -h[1], -h[2]])));
}

/** Type (1..8) of a Universal tooth number. */
function typeOf(universal: number): number {
  if (universal <= 8) return 9 - universal;
  if (universal <= 16) return universal - 8;
  if (universal <= 24) return 25 - universal;
  return universal - 24;
}

/** Moves the lower jaw and its teeth to a mouth open by `degrees`. */
export function openJaw(jaw: Jaw, degrees: number) {
  jaw.open = Math.min(MAX_OPEN, Math.max(0, degrees));
  const swing = hinge(jaw.open);
  for (const t of jaw.teeth) {
    t.model = t.arch === "lower" ? multiply(swing, t.closed) : t.closed;
    t.inverse = invertAffine(t.model);
    t.crownCentre = transformPoint(t.model, [0, 0, t.spec.h * CROWN_CENTRE]);
    t.centre = transformPoint(t.model, [0, 0, (t.spec.h - t.spec.root) / 2]);
    t.outward = normalize(transformDir(t.model, [0, 1, 0]));
  }
  for (const b of jaw.bones) if (b.arch === "lower") b.model = swing;
}

export function buildJaw(open = REST_OPEN): Jaw {
  const teeth: ToothPlacement[] = [];
  for (let universal = 1; universal <= 32; universal++) {
    const p = TOOTH_PLACEMENTS[universal];
    const arch: Arch = universal <= 16 ? "upper" : "lower";
    const type = typeOf(universal);
    const closed = fromBasis([p[0], p[1], p[2]], [p[3], p[4], p[5]], [p[6], p[7], p[8]], [p[9], p[10], p[11]]);
    teeth.push({
      universal, arch, type, spec: TOOTH_SPECS[arch][type - 1], closed,
      model: closed, inverse: closed, mirrored: det3(closed) < 0,
      crownCentre: [0, 0, 0], centre: [0, 0, 0], outward: [0, 0, 1],
    });
  }
  const still = translation([0, 0, 0]);
  const jaw: Jaw = {
    teeth,
    bones: [
      { arch: "upper", mesh: buildBoneMesh("upper"), model: still },
      { arch: "lower", mesh: buildBoneMesh("lower"), model: still },
    ],
    open,
  };
  openJaw(jaw, open);
  return jaw;
}
