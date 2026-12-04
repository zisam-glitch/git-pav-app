import {
  fromBasis, invertAffine, multiply, rotationX, transformDir, transformPoint, translation, det3, normalize,
  type Mat4, type Vec3,
} from "./mat";
import { CROWN_CENTRE, TOOTH_SPECS, VERTEX_SIZE, buildGumMesh, type Arch, type MeshData, type ToothSpec } from "./tooth-mesh";

// Where each of the 32 teeth sits. The model faces the viewer as a dentist
// faces a patient: the patient's right is on the left (-x), up is +y and the
// front teeth point towards the viewer (+z). Units are millimetres.

export interface ToothPlacement {
  /** Stored Universal number, 1 to 32. */
  universal: number;
  arch: Arch;
  /** 1 central incisor to 8 third molar. */
  type: number;
  spec: ToothSpec;
  model: Mat4;
  inverse: Mat4;
  /** True when the placement mirrors the mesh (the patient's right side). */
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
  gums: { arch: Arch; mesh: MeshData; model: Mat4 }[];
  /** Centre and half-extent of everything drawn, for framing the whole mouth. */
  centre: Vec3;
  radius: number;
}

interface Curve { a: number; b: number; quarter: number }

const CURVES: Record<Arch, Curve> = {
  upper: { a: 27.5, b: 41, quarter: 0 },
  lower: { a: 25.5, b: 38.5, quarter: 0 },
};
const STEPS = 240;

function quarterLength(c: Curve): number {
  let len = 0, px = 0, pz = 0;
  for (let i = 1; i <= STEPS; i++) {
    const t = (i / STEPS) * (Math.PI / 2);
    const x = c.a * Math.sin(t), z = -c.b * (1 - Math.cos(t));
    len += Math.hypot(x - px, z - pz);
    px = x; pz = z;
  }
  return len;
}
CURVES.upper.quarter = quarterLength(CURVES.upper);
CURVES.lower.quarter = quarterLength(CURVES.lower);

/** Point and tangent on the left half of an arch, `s` millimetres from the midline. */
function curveAt(c: Curve, s: number): { x: number; z: number; tx: number; tz: number } {
  if (s >= c.quarter) return { x: c.a, z: -c.b - (s - c.quarter), tx: 0, tz: -1 };
  // Walk the ellipse until the arc length reaches s.
  let len = 0, px = 0, pz = 0;
  for (let i = 1; i <= STEPS; i++) {
    const t = (i / STEPS) * (Math.PI / 2);
    const x = c.a * Math.sin(t), z = -c.b * (1 - Math.cos(t));
    const step = Math.hypot(x - px, z - pz);
    if (len + step >= s) {
      const f = (s - len) / step;
      return { x: px + (x - px) * f, z: pz + (z - pz) * f, tx: (x - px) / step, tz: (z - pz) / step };
    }
    len += step; px = x; pz = z;
  }
  return { x: c.a, z: -c.b, tx: 0, tz: -1 };
}

/** How far the mouth is open, as each arch's swing about the jaw hinge (radians). */
export const JAW_OPEN = 0.21;
const REST_GAP = 8.6; // each arch's gum line sits this far from the bite plane
const GAP = 0.12; // between neighbouring teeth

/** Axes at a point on an arch, before the arch is swung open. `s` is signed: negative is the patient's right. */
function archFrame(arch: Arch, s: number) {
  const side = s < 0 ? -1 : 1;
  const p = curveAt(CURVES[arch], Math.abs(s));
  const distal: Vec3 = [side * p.tx, 0, p.tz];
  const outward: Vec3 = normalize([side * -p.tz, 0, p.tx]);
  const crownward: Vec3 = [0, arch === "upper" ? -1 : 1, 0];
  const origin: Vec3 = [side * p.x, 0, p.z];
  return { origin, distal, outward, crownward };
}

function archPose(arch: Arch): Mat4 {
  const c = CURVES[arch];
  const hinge: Vec3 = [0, 0, -c.b - 22];
  const swing = arch === "upper" ? -JAW_OPEN : JAW_OPEN;
  const lift = translation([0, arch === "upper" ? REST_GAP : -REST_GAP, 0]);
  return multiply(translation(hinge), multiply(rotationX(swing), multiply(translation([-hinge[0], -hinge[1], -hinge[2]]), lift)));
}

/** Universal number for a tooth type (1..8) on a side of an arch. */
function universalNumber(arch: Arch, side: -1 | 1, type: number): number {
  if (arch === "upper") return side < 0 ? 9 - type : 8 + type; // right 8..1, left 9..16
  return side < 0 ? 24 + type : 25 - type; // right 25..32, left 24..17
}

export function buildJaw(): Jaw {
  const teeth: ToothPlacement[] = [];
  const gums: Jaw["gums"] = [];

  for (const arch of ["upper", "lower"] as const) {
    const pose = archPose(arch);
    const specs = TOOTH_SPECS[arch];
    const centres: number[] = [];
    const edges: number[] = [0];
    let s = 0;
    for (const spec of specs) {
      centres.push(s + spec.w / 2);
      s += spec.w + GAP;
      edges.push(s);
    }
    const half = s;

    for (const side of [-1, 1] as const) {
      specs.forEach((spec, i) => {
        const f = archFrame(arch, side * centres[i]);
        const local = fromBasis(f.distal, f.outward, f.crownward, f.origin);
        const model = multiply(pose, local);
        const mid = (spec.h - spec.root) / 2;
        teeth.push({
          universal: universalNumber(arch, side, i + 1),
          arch, type: i + 1, spec, model,
          inverse: invertAffine(model),
          mirrored: det3(model) < 0,
          crownCentre: transformPoint(model, [0, 0, spec.h * CROWN_CENTRE]),
          centre: transformPoint(model, [0, 0, mid]),
          outward: normalize(transformDir(model, [0, 1, 0])),
        });
      });
    }

    const depthAt = (dist: number) => {
      // Blend the depth of the two nearest teeth so the ridge swells round the molars.
      let i = 0;
      while (i < centres.length - 1 && dist > centres[i + 1]) i++;
      const j = Math.min(i + 1, centres.length - 1);
      const span = centres[j] - centres[i] || 1;
      const t = Math.min(1, Math.max(0, (dist - centres[i]) / span));
      return specs[i].d + (specs[j].d - specs[i].d) * t;
    };
    const mesh = buildGumMesh(
      half + 1.5,
      (at) => {
        const f = archFrame(arch, at);
        return { origin: f.origin, outward: f.outward, rootward: [0, -f.crownward[1], 0] };
      },
      (at) => 1.9 + 0.5 * depthAt(Math.abs(at)),
      (at) => edges.reduce((best, e) => Math.max(best, Math.exp(-(((Math.abs(at) - e) / 1.3) ** 2))), 0),
    );
    gums.push({ arch, mesh, model: pose });
  }

  teeth.sort((a, b) => a.universal - b.universal);
  // Frame everything that is drawn: the gum ridges reach furthest in every direction.
  let min: Vec3 = [Infinity, Infinity, Infinity], max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const gum of gums) {
    const v = gum.mesh.vertices;
    for (let i = 0; i < v.length; i += VERTEX_SIZE) {
      const p = transformPoint(gum.model, [v[i], v[i + 1], v[i + 2]]);
      min = [Math.min(min[0], p[0]), Math.min(min[1], p[1]), Math.min(min[2], p[2])];
      max = [Math.max(max[0], p[0]), Math.max(max[1], p[1]), Math.max(max[2], p[2])];
    }
  }
  const centre: Vec3 = [0, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  const radius = Math.max(max[0] - min[0], max[1] - min[1]) / 2;
  return { teeth, gums, centre, radius };
}
