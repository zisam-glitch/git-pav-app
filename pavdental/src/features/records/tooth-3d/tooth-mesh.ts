import { clamp, lerp, smoothstep, type Vec3 } from "./mat";

// Tooth shapes for the 3D chart, built from measurements instead of a model
// file so the app ships no extra asset. A tooth sits in its own frame, in
// millimetres:
//   +x distal (away from the midline along the arch), -x mesial
//   +y buccal (towards the cheek or lip), -y lingual
//   +z towards the biting surface; z = 0 is the gum line; roots run to -z
// The shapes are schematic, not anatomical records: they show which tooth is
// which, not what a patient's own tooth looks like.

export type Arch = "upper" | "lower";
export type ToothKind = "incisor" | "canine" | "premolar" | "molar";

export interface ToothSpec {
  kind: ToothKind;
  /** Mesiodistal width, buccolingual depth, crown height, root length (mm). */
  w: number; d: number; h: number; root: number;
  roots: 1 | 2 | 3;
}

/** Index 0 is the central incisor (FDI x1), index 7 the third molar (FDI x8). */
export const TOOTH_SPECS: Record<Arch, readonly ToothSpec[]> = {
  upper: [
    { kind: "incisor", w: 8.6, d: 7.0, h: 10.5, root: 13, roots: 1 },
    { kind: "incisor", w: 6.6, d: 6.2, h: 9.3, root: 13, roots: 1 },
    { kind: "canine", w: 7.6, d: 8.0, h: 10.2, root: 16.5, roots: 1 },
    { kind: "premolar", w: 7.0, d: 9.0, h: 8.2, root: 14, roots: 1 },
    { kind: "premolar", w: 6.8, d: 9.0, h: 7.6, root: 14, roots: 1 },
    { kind: "molar", w: 10.2, d: 11.0, h: 7.2, root: 12.5, roots: 3 },
    { kind: "molar", w: 9.2, d: 10.8, h: 6.8, root: 11.5, roots: 3 },
    { kind: "molar", w: 8.4, d: 10.0, h: 6.2, root: 10.5, roots: 3 },
  ],
  lower: [
    { kind: "incisor", w: 5.3, d: 6.0, h: 9.0, root: 12.5, roots: 1 },
    { kind: "incisor", w: 5.9, d: 6.4, h: 9.4, root: 13.5, roots: 1 },
    { kind: "canine", w: 6.9, d: 7.6, h: 10.6, root: 15.5, roots: 1 },
    { kind: "premolar", w: 7.0, d: 7.6, h: 8.4, root: 14, roots: 1 },
    { kind: "premolar", w: 7.2, d: 8.2, h: 7.8, root: 14.5, roots: 1 },
    { kind: "molar", w: 11.0, d: 10.2, h: 7.4, root: 13, roots: 2 },
    { kind: "molar", w: 10.4, d: 10.0, h: 6.9, root: 12.5, roots: 2 },
    { kind: "molar", w: 9.8, d: 9.4, h: 6.6, root: 11, roots: 2 },
  ],
};

/** Interleaved per vertex: position (3), normal (3), part (1: 0 crown, 1 root, 2 pulp), shade (1). */
export const VERTEX_SIZE = 8;

export interface MeshData {
  vertices: Float32Array;
  indices: Uint16Array;
}

class Builder {
  pos: number[] = [];
  aux: number[] = [];
  idx: number[] = [];

  vertex(p: Vec3, part: number, shade: number): number {
    this.pos.push(p[0], p[1], p[2]);
    this.aux.push(part, shade);
    return this.pos.length / 3 - 1;
  }

  /**
   * A closed or open tube of rings. `ring(i, j)` gives the point on ring i
   * (0..rings) at segment j (0..segs-1). A pole closes the first and/or last ring.
   */
  tube(rings: number, segs: number, ring: (i: number, j: number) => { p: Vec3; shade?: number },
    part: number, poleStart: Vec3 | null, poleEnd: Vec3 | null) {
    const start = this.pos.length / 3;
    for (let i = 0; i <= rings; i++) {
      for (let j = 0; j < segs; j++) {
        const v = ring(i, j);
        this.vertex(v.p, part, v.shade ?? 1);
      }
    }
    const at = (i: number, j: number) => start + i * segs + (j % segs);
    for (let i = 0; i < rings; i++) {
      for (let j = 0; j < segs; j++) {
        this.idx.push(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i, j + 1));
      }
    }
    if (poleStart) {
      const pole = this.vertex(poleStart, part, 1);
      for (let j = 0; j < segs; j++) this.idx.push(pole, at(0, j), at(0, j + 1));
    }
    if (poleEnd) {
      const pole = this.vertex(poleEnd, part, 1);
      for (let j = 0; j < segs; j++) this.idx.push(pole, at(rings, j + 1), at(rings, j));
    }
  }

  build(): MeshData {
    const count = this.pos.length / 3;
    const { pos, idx } = this;
    // Make every triangle face outwards: a closed shape wound the wrong way has negative volume.
    let volume = 0;
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
      volume += pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1])
        - pos[a + 1] * (pos[b] * pos[c + 2] - pos[b + 2] * pos[c])
        + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]);
    }
    if (volume < 0) for (let t = 0; t < idx.length; t += 3) { const s = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = s; }

    const normals = new Float32Array(count * 3);
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
      const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const k of [a, b, c]) { normals[k] += nx; normals[k + 1] += ny; normals[k + 2] += nz; }
    }
    const vertices = new Float32Array(count * VERTEX_SIZE);
    for (let i = 0; i < count; i++) {
      const nx = normals[i * 3], ny = normals[i * 3 + 1], nz = normals[i * 3 + 2];
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      vertices.set([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], nx / l, ny / l, nz / l, this.aux[i * 2], this.aux[i * 2 + 1]], i * VERTEX_SIZE);
    }
    return { vertices, indices: new Uint16Array(idx) };
  }
}

const spow = (v: number, e: number) => Math.sign(v) * Math.pow(Math.abs(v), e);

/** Where the crown's centre sits, as a share of crown height above the gum line. */
export const CROWN_CENTRE = 0.38;

/** How square a tooth's outline is, seen from the biting surface: 1 is an ellipse, lower is boxier. */
const OUTLINE: Record<ToothKind, number> = { molar: 0.62, premolar: 0.82, canine: 0.95, incisor: 0.7 };
/** How far the rounded shoulder drops from the biting surface to the side walls, as a share of crown height. */
const SHOULDER: Record<ToothKind, number> = { molar: 0.15, premolar: 0.14, canine: 0.07, incisor: 0.045 };

/** A width profile up the crown: `neck` at the gum line, 1 at the widest point (`peak`), `rim` at the top. */
const profile = (u: number, neck: number, peak: number, rim: number) =>
  u < peak ? lerp(neck, 1, Math.sin((Math.PI / 2) * (u / peak))) : lerp(1, rim, ((u - peak) / (1 - peak)) ** 2);
const hump = (u: number, at: number, wide: number) => Math.exp(-(((u - at) / wide) ** 2));

/**
 * The crown's outline at a height: u runs 0 at the gum line to 1 at the rim of
 * the biting surface. Back teeth are barrels that narrow to the neck; front
 * teeth are wedges, full at the gum and thin at the edge.
 */
function section(spec: ToothSpec, arch: Arch, type: number, u: number, theta: number): { x: number; y: number; mid: number } {
  const { kind, w, d } = spec;
  const e = OUTLINE[kind];
  const cx = spow(Math.cos(theta), e), cy = spow(Math.sin(theta), e);
  if (kind === "molar" || kind === "premolar") {
    const molar = kind === "molar";
    let sx = profile(u, molar ? 0.8 : 0.76, 0.55, molar ? 0.94 : 0.9);
    // The cheek side is fullest low down, the tongue side half way up.
    let sy = profile(u, molar ? 0.8 : 0.78, cy > 0 ? 0.38 : 0.55, cy > 0 ? 0.86 : 0.9);
    if (molar) {
      // A groove runs down the cheek and tongue sides between the cusps.
      const notch = 1 - 0.045 * Math.exp(-((cx / 0.13) ** 2)) * Math.abs(cy) * smoothstep(0.3, 1, u) * (type === 8 ? 0.4 : 1);
      sx *= notch; sy *= notch;
    }
    let x = (w / 2) * sx * cx;
    if (molar && arch === "upper") x += 0.07 * w * cy * u; // upper molars are slightly rhomboid
    return { x, y: (d / 2) * sy * cy, mid: 0 };
  }
  const canine = kind === "canine";
  // Lip and tongue faces as curves up the crown; the tongue side carries a
  // swelling near the gum and a hollow above it.
  const lip = d * (0.46 + (canine ? 0.09 : 0.06) * Math.sin(Math.PI * u) - (canine ? 0.16 : 0.13) * u);
  const edge = canine ? 0.24 : 0.11;
  const hollow = (1 - cx * cx) * (0.05 * hump(u, 0.62, 0.22) - 0.05 * hump(u, 0.2, 0.16));
  const tongue = lerp(-0.46 * d, lip - edge * d, Math.pow(u, canine ? 1.5 : 1.7)) + d * hollow * (1 - u);
  const mid = (lip + tongue) / 2;
  const sx = canine ? profile(u, 0.66, 0.6, 0.62) : profile(u, 0.66, 0.8, 0.97);
  return { x: (w / 2) * sx * cx, y: mid + ((lip - tongue) / 2) * cy, mid };
}

/** Height of the biting surface over the outline (a, b each -1..1), as a share of crown height, and how dark its grooves read. */
function biteSurface(spec: ToothSpec, arch: Arch, type: number, a: number, b: number): { z: number; shade: number } {
  const { kind } = spec;
  const cusp = (ca: number, cb: number, wa: number, wb: number) => Math.exp(-((a - ca) ** 2) / wa - ((b - cb) ** 2) / wb);
  if (kind === "molar") {
    const soft = type === 8 ? 0.55 : 1; // wisdom teeth are rounder
    let cusps: number, across: number;
    if (arch === "upper") {
      // Four cusps; the front tongue-side one is the largest.
      cusps = cusp(-0.5, 0.52, 0.11, 0.11) + 0.9 * cusp(0.5, 0.52, 0.1, 0.1) + 1.06 * cusp(-0.42, -0.48, 0.15, 0.14) + 0.68 * cusp(0.55, -0.55, 0.09, 0.09);
      across = Math.exp(-(((a - 0.08) / 0.13) ** 2));
    } else if (type === 6) {
      // The lower first molar has five: three on the cheek side.
      cusps = cusp(-0.6, 0.5, 0.08, 0.11) + 0.94 * cusp(0, 0.55, 0.07, 0.1) + 0.66 * cusp(0.62, 0.4, 0.06, 0.09)
        + 1.05 * cusp(-0.5, -0.5, 0.11, 0.11) + cusp(0.48, -0.5, 0.11, 0.11);
      across = Math.max(Math.exp(-(((a + 0.3) / 0.11) ** 2)) * smoothstep(-0.5, 0.2, b), Math.exp(-(((a - 0.34) / 0.11) ** 2)) * smoothstep(-0.2, 0.3, b),
        Math.exp(-((a / 0.12) ** 2)) * smoothstep(0.1, -0.3, b));
    } else {
      cusps = cusp(-0.5, 0.5, 0.11, 0.11) + 0.92 * cusp(0.5, 0.5, 0.1, 0.1) + 1.04 * cusp(-0.5, -0.5, 0.11, 0.11) + 0.9 * cusp(0.5, -0.5, 0.1, 0.1);
      across = Math.exp(-((a / 0.13) ** 2));
    }
    const inner = Math.exp(-(a * a + b * b) / 0.5);
    const grooves = Math.max(Math.exp(-((b / 0.13) ** 2)), across) * inner;
    const pit = Math.exp(-(a * a + b * b) / 0.04);
    return {
      z: lerp(0.97, 0.8 + 0.2 * Math.min(cusps, 1.08) - 0.075 * grooves - 0.045 * pit, soft),
      shade: 1 - soft * clamp(0.3 * grooves + 0.18 * pit, 0, 0.55),
    };
  }
  if (kind === "premolar") {
    // A tall cheek-side cusp and a lower tongue-side one, with a groove between.
    const tongue = arch === "upper" ? 0.82 : type === 4 ? 0.42 : 0.7;
    const line = arch === "upper" ? 0 : -0.14;
    const cusps = cusp(0, 0.5, 0.42, 0.13) + tongue * cusp(0, -0.52, 0.3, 0.11);
    const groove = Math.exp(-(((b - line) / 0.14) ** 2)) * Math.exp(-((a / 0.7) ** 2));
    return { z: 0.76 + 0.24 * Math.min(cusps, 1.05) - 0.07 * groove, shade: 1 - clamp(0.3 * groove, 0, 0.5) };
  }
  if (kind === "canine") return { z: 1 - 0.36 * Math.pow(Math.abs(a), 1.35) * (a > 0 ? 1.15 : 1), shade: 1 }; // one pointed cusp
  // Incisors: a straight edge whose far corner is rounder than the near one.
  const round = type === 2 ? 0.14 : 0.08;
  return { z: 1 - 0.02 * a * a - round * smoothstep(0.45, 1, a) ** 2 - 0.02 * smoothstep(0.6, 1, -a) ** 2, shade: 1 };
}

/** Where the side walls end and the biting surface begins, and where the gum line is, along phi. */
const CAP = 0.4 * Math.PI, NECK = 0.92 * Math.PI;

/** One point on the crown: phi runs from the middle of the biting surface (0), down the side walls, to under the gum (pi). */
function crownPoint(spec: ToothSpec, arch: Arch, type: number, phi: number, theta: number): { p: Vec3; shade: number } {
  const { kind, h } = spec;
  const e = OUTLINE[kind];
  const cx = spow(Math.cos(theta), e), cy = spow(Math.sin(theta), e);
  const drop = SHOULDER[kind];
  const rim = section(spec, arch, type, 1, theta);
  const rimZ = h * (biteSurface(spec, arch, type, cx, cy).z - drop);
  if (phi <= CAP) {
    // The biting surface: rings close in from the rim, rounding over the shoulder.
    const r = phi / CAP;
    const top = biteSurface(spec, arch, type, cx * r, cy * r);
    const z = h * (top.z - drop * (1 - Math.sqrt(Math.max(0, 1 - r ** 3))));
    return { p: [rim.x * r, rim.mid + (rim.y - rim.mid) * r, z], shade: lerp(1, top.shade, smoothstep(1, 0.75, r)) };
  }
  if (phi <= NECK) {
    const u = 1 - (phi - CAP) / (NECK - CAP);
    const at = section(spec, arch, type, u, theta);
    return { p: [at.x, at.y, rimZ * u], shade: 1 };
  }
  // Under the gum line the crown closes inside the root, so no rim shows round the neck.
  const q = (phi - NECK) / (Math.PI - NECK);
  const neck = section(spec, arch, type, 0, theta);
  return { p: [neck.x * (1 - q), neck.y * (1 - q), -0.5 * q], shade: 1 };
}

/** A tapering root from `base` to `apex`, wider one way than the other. `capped` closes the top, for roots that branch off a trunk. */
function addRoot(b: Builder, base: Vec3, apex: Vec3, rx: number, ry: number, bend: Vec3, blunt = false, square = 1, capped = false, part = 1) {
  const rings = part === 1 ? 16 : 9, segs = part === 1 ? 28 : 12;
  const centre = (s: number): Vec3 => [
    lerp(base[0], apex[0], s) + bend[0] * s * s,
    lerp(base[1], apex[1], s) + bend[1] * s * s,
    lerp(base[2], apex[2], s),
  ];
  b.tube(rings, segs, (i, j) => {
    // A blunt end needs its rings packed towards the tip to stay round.
    const s = blunt ? (1 - Math.pow(1 - i / rings, 1.9)) * 0.985 : (i / rings) * 0.94;
    const f = blunt ? Math.pow(1 - Math.pow(s, 3), 0.5) : Math.pow(1 - Math.pow(s, 2.2), 0.62);
    const a = (j / segs) * Math.PI * 2;
    const c = centre(s);
    return { p: [c[0] + spow(Math.cos(a), square) * rx * f, c[1] + spow(Math.sin(a), square) * ry * f, c[2]] };
  }, part, capped ? [base[0], base[1], base[2] + 0.5 * Math.min(rx, ry)] : null, centre(1));
}

/** Crown radius at the gum line, so the root meets it without a step. */
function neckRadii(spec: ToothSpec, arch: Arch, type: number): [number, number] {
  return [section(spec, arch, type, 0, 0).x, section(spec, arch, type, 0, Math.PI / 2).y];
}

/** Share of the tooth's width that the pulp and its canals take up. */
const PULP = 0.36;

/** The mesh for one tooth type (1 central incisor to 8 third molar) of an arch. */
export function buildToothMesh(arch: Arch, type: number): MeshData {
  const spec = TOOTH_SPECS[arch][type - 1];
  const b = new Builder();
  const [rx, ry] = neckRadii(spec, arch, type);
  const { w, d, h, root: len } = spec;
  // The root starts on the gum line with the crown's own outline, so the two meet cleanly.
  const square = OUTLINE[spec.kind];

  // Roots as [base, apex, rx, ry, bend, blunt, square, capped].
  type Root = [Vec3, Vec3, number, number, Vec3, boolean, number, boolean];
  const roots: Root[] = [];
  if (spec.roots === 1) {
    const lean: Vec3 = spec.kind === "incisor" ? [0.4, -0.6, 0] : [1.1, 0, 0];
    roots.push([[0, 0, 0], [0, 0, -len], rx, ry, lean, false, square, false]);
  } else {
    // A short trunk, then the roots part.
    roots.push([[0, 0, 0], [0, 0, -0.36 * len], rx, ry, [0, 0, 0], true, square, false]);
    const fork = -0.12 * len;
    if (spec.roots === 2) {
      roots.push([[-0.25 * w, 0, fork], [-0.3 * w, 0, -len], 0.2 * w, 0.36 * d, [0.8, 0, 0], false, 1, true]);
      roots.push([[0.25 * w, 0, fork], [0.34 * w, 0, -0.94 * len], 0.18 * w, 0.32 * d, [0.9, 0, 0], false, 1, true]);
    } else {
      roots.push([[-0.24 * w, 0.2 * d, fork], [-0.3 * w, 0.27 * d, -0.95 * len], 0.18 * w, 0.19 * d, [0.7, 0, 0], false, 1, true]);
      roots.push([[0.24 * w, 0.2 * d, fork], [0.32 * w, 0.25 * d, -0.9 * len], 0.16 * w, 0.17 * d, [0.5, 0, 0], false, 1, true]);
      roots.push([[0, -0.2 * d, fork], [0, -0.52 * d, -len], 0.24 * w, 0.2 * d, [0, 0.9, 0], false, 1, true]);
    }
  }

  // The pulp goes in first, so it is drawn before the see-through tooth around it:
  // a chamber in the crown and a canal down each root.
  const inner = (phi: number, theta: number): { p: Vec3 } => {
    const c = crownPoint(spec, arch, type, phi, theta).p;
    return { p: [c[0] * PULP, c[1] * PULP, h * (0.02 + 0.56 * clamp(c[2] / h, -0.1, 1.2))] };
  };
  const pr = 10, ps = 16;
  b.tube(pr - 2, ps, (i, j) => inner(((i + 1) / pr) * Math.PI, (j / ps) * Math.PI * 2), 2, inner(0, 0).p, inner(Math.PI, 0).p);
  for (const [base, apex, x, y, bend, blunt] of roots) {
    const top: Vec3 = [base[0], base[1], Math.max(base[2], 0)];
    addRoot(b, top, apex, x * PULP * 0.8, y * PULP * 0.8, bend, blunt, 1, true, 2);
  }

  const rings = 34, segs = 56;
  const tip = crownPoint(spec, arch, type, 0, 0);
  const under = crownPoint(spec, arch, type, Math.PI, 0);
  b.tube(rings - 2, segs, (i, j) => crownPoint(spec, arch, type, ((i + 1) / rings) * Math.PI, (j / segs) * Math.PI * 2),
    0, tip.p, under.p);
  for (const r of roots) addRoot(b, ...r);
  return b.build();
}

/** A gum ridge swept along an arch. `frame(s)` gives the arch point and axes at arc length s. */
export function buildGumMesh(
  half: number,
  frame: (s: number) => { origin: Vec3; outward: Vec3; rootward: Vec3 },
  thickness: (s: number) => number,
  papilla: (s: number) => number,
): MeshData {
  const b = new Builder();
  const rings = 150, segs = 24;
  const point = (s: number, a: number, grow: number): Vec3 => {
    const f = frame(s);
    const ca = spow(Math.cos(a), 0.45), sa = spow(Math.sin(a), 0.5);
    const out = ca * thickness(s) * grow;
    // The edge by the crowns rises between teeth and dips around each one.
    const margin = sa < 0 ? -sa * (1.5 * papilla(s) - 0.4) : 0;
    const depth = 7.3 + sa * 7.4 * grow - margin;
    return [
      f.origin[0] + f.outward[0] * out + f.rootward[0] * depth,
      f.origin[1] + f.outward[1] * out + f.rootward[1] * depth,
      f.origin[2] + f.outward[2] * out + f.rootward[2] * depth,
    ];
  };
  const sAt = (i: number) => -half + (i / rings) * 2 * half;
  const grow = (i: number) => {
    const edge = Math.min(i, rings - i) / 5;
    return edge >= 1 ? 1 : 0.45 + 0.55 * Math.sin((edge * Math.PI) / 2);
  };
  const centre = (s: number): Vec3 => {
    const f = frame(s);
    return [f.origin[0] + f.rootward[0] * 7.3, f.origin[1] + f.rootward[1] * 7.3, f.origin[2] + f.rootward[2] * 7.3];
  };
  b.tube(rings, segs, (i, j) => ({ p: point(sAt(i), (j / segs) * Math.PI * 2, grow(i)) }), 0, centre(-half - 1.2), centre(half + 1.2));
  return b.build();
}
