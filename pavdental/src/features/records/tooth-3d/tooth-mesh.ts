import { lerp, smoothstep, type Vec3 } from "./mat";
import { TOOTH_MODEL } from "./tooth-model-data";

// Tooth shapes for the 3D chart. The outside of each tooth is a scanned model
// (see tooth-model-data.ts for its source and licence); the pulp inside and the
// gum ridges are built here. A tooth sits in its own frame, in millimetres:
//   +x distal (away from the midline along the arch), -x mesial
//   +y buccal (towards the cheek or lip), -y lingual
//   +z towards the biting surface; z = 0 is where crown meets root; roots run to -z
// The shapes are typical teeth, not anatomical records: they show which tooth
// is which, not what a patient's own tooth looks like.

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
    { kind: "incisor", w: 8.0, d: 7.8, h: 9.4, root: 14.1, roots: 1 },
    { kind: "incisor", w: 6.9, d: 6.4, h: 9.2, root: 12.8, roots: 1 },
    { kind: "canine", w: 6.7, d: 7.5, h: 10.8, root: 16.2, roots: 1 },
    { kind: "premolar", w: 8.2, d: 9.0, h: 7.9, root: 14.6, roots: 2 },
    { kind: "premolar", w: 7.8, d: 7.7, h: 7.9, root: 14.6, roots: 1 },
    { kind: "molar", w: 10.5, d: 11.7, h: 7.9, root: 12.6, roots: 3 },
    { kind: "molar", w: 8.4, d: 9.4, h: 7.6, root: 11.4, roots: 3 },
    { kind: "molar", w: 7.8, d: 9.0, h: 7.3, root: 10.2, roots: 3 },
  ],
  lower: [
    { kind: "incisor", w: 5.5, d: 6.6, h: 8.2, root: 13.3, roots: 1 },
    { kind: "incisor", w: 5.2, d: 6.4, h: 9.4, root: 14.1, roots: 1 },
    { kind: "canine", w: 6.6, d: 7.0, h: 11.0, root: 16.0, roots: 1 },
    { kind: "premolar", w: 7.2, d: 8.5, h: 7.5, root: 15.0, roots: 1 },
    { kind: "premolar", w: 7.3, d: 8.0, h: 7.1, root: 15.4, roots: 1 },
    { kind: "molar", w: 11.1, d: 11.2, h: 8.2, root: 13.3, roots: 2 },
    { kind: "molar", w: 9.8, d: 10.3, h: 7.3, root: 12.7, roots: 2 },
    { kind: "molar", w: 9.0, d: 9.8, h: 7.5, root: 10.5, roots: 2 },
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

/** Share of the tooth's width that the pulp and its canals take up. */
const PULP = 0.36;

const BASE64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function bytesOf(text: string): Uint8Array {
  const value = new Uint8Array(128);
  for (let i = 0; i < 64; i++) value[BASE64.charCodeAt(i)] = i;
  const pad = text.endsWith("==") ? 2 : text.endsWith("=") ? 1 : 0;
  const out = new Uint8Array((text.length / 4) * 3 - pad);
  for (let i = 0, o = 0; i < text.length; i += 4) {
    const n = (value[text.charCodeAt(i)] << 18) | (value[text.charCodeAt(i + 1)] << 12)
      | (value[text.charCodeAt(i + 2)] << 6) | value[text.charCodeAt(i + 3)];
    if (o < out.length) out[o++] = n >> 16;
    if (o < out.length) out[o++] = (n >> 8) & 255;
    if (o < out.length) out[o++] = n & 255;
  }
  return out;
}

/** Positions are stored to 1/4095 of the tooth's box. */
const STEPS = 4095;

interface Shell { count: number; pos: Float32Array; crown: Uint8Array; idx: Uint16Array }

/** Unpacks one tooth written by scripts/convert-teeth-model.mjs (the layout is described there). */
export function unpackTooth(data: string): Shell {
  const bytes = bytesOf(data);
  const view = new DataView(bytes.buffer);
  const count = view.getUint16(0, true), triangles = view.getUint16(2, true), flip = bytes[28] === 1;
  let o = 29;
  const varint = () => {
    let v = 0, shift = 0, byte = 0;
    do { byte = bytes[o++]; v |= (byte & 127) << shift; shift += 7; } while (byte & 128);
    return v;
  };
  const pos = new Float32Array(count * 3);
  for (let k = 0; k < 3; k++) {
    const min = view.getFloat32(4 + k * 4, true), size = view.getFloat32(16 + k * 4, true);
    let q = 0;
    for (let i = 0; i < count; i++) {
      const z = varint();
      q += z & 1 ? -((z + 1) >> 1) : z >> 1;
      pos[i * 3 + k] = min + (q * size) / STEPS;
    }
  }
  const crown = new Uint8Array(count);
  for (let i = 0; i < count; i++) crown[i] = (bytes[o + (i >> 3)] >> (i & 7)) & 1;
  o += Math.ceil(count / 8);
  const idx = new Uint16Array(triangles * 3);
  let high = 0;
  for (let j = 0; j < idx.length; j++) {
    const v = high - varint();
    idx[j] = v;
    if (v === high) high++;
  }
  if (flip) for (let t = 0; t < idx.length; t += 3) { const s = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = s; }
  return { count, pos, crown, idx };
}

/** The scanned tooth with normals, and its fissures and other hollows marked to read darker. */
function shellMesh({ count, pos, crown, idx }: Shell): MeshData {
  const normal = new Float32Array(count * 3);
  const around = new Float32Array(count * 4); // sum of neighbouring corners, and how many
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const k of [a, b, c]) {
      normal[k] += nx; normal[k + 1] += ny; normal[k + 2] += nz;
      const n = (k / 3) * 4;
      around[n] += pos[a] + pos[b] + pos[c]; around[n + 1] += pos[a + 1] + pos[b + 1] + pos[c + 1];
      around[n + 2] += pos[a + 2] + pos[b + 2] + pos[c + 2]; around[n + 3] += 3;
    }
  }
  const vertices = new Float32Array(count * VERTEX_SIZE);
  for (let i = 0; i < count; i++) {
    const p = i * 3, n = i * 4;
    const l = Math.hypot(normal[p], normal[p + 1], normal[p + 2]) || 1;
    const nx = normal[p] / l, ny = normal[p + 1] / l, nz = normal[p + 2] / l;
    // A point that sits below the middle of its neighbours is in a hollow.
    const m = around[n + 3] || 1;
    const hollow = (around[n] / m - pos[p]) * nx + (around[n + 1] / m - pos[p + 1]) * ny + (around[n + 2] / m - pos[p + 2]) * nz;
    const shade = crown[i] ? 1 - smoothstep(HOLLOW[0], HOLLOW[1], hollow) : 1;
    vertices.set([pos[p], pos[p + 1], pos[p + 2], nx, ny, nz, crown[i] ? 0 : 1, shade], i * VERTEX_SIZE);
  }
  return { vertices, indices: idx };
}
/** How far (mm) a point sits below its neighbours before it starts to darken, and where it is darkest. */
const HOLLOW: [number, number] = [0.004, 0.05];

/** The mesh for one tooth type (1 central incisor to 8 third molar) of an arch. */
export function buildToothMesh(arch: Arch, type: number): MeshData {
  const key = `${arch}${type}`;
  let mesh = built.get(key);
  if (!mesh) built.set(key, mesh = unpackAndBuild(arch, type));
  return mesh;
}
/** Unpacking takes a moment, so each tooth is built once and kept. */
const built = new Map<string, MeshData>();

function unpackAndBuild(arch: Arch, type: number): MeshData {
  const spec = TOOTH_SPECS[arch][type - 1];
  const model = TOOTH_MODEL[`${arch}${type}`];
  const shell = shellMesh(unpackTooth(model.data));
  const { w, d, h } = spec;

  // The scan is of the outside only, so the pulp is drawn in: a chamber in the
  // crown and a canal towards the end of each root. It comes first in the mesh,
  // so it is drawn before the see-through tooth around it.
  const b = new Builder();
  const rx = (w / 2) * PULP, ry = (d / 2) * PULP, low = -0.1 * h, high = 0.56 * h;
  const chamber = (phi: number, theta: number): { p: Vec3 } => {
    const r = Math.sin(phi);
    return { p: [Math.cos(theta) * rx * r, Math.sin(theta) * ry * r, lerp(low, high, (Math.cos(phi) + 1) / 2)] };
  };
  const pr = 10, ps = 16;
  b.tube(pr - 2, ps, (i, j) => chamber(((i + 1) / pr) * Math.PI, (j / ps) * Math.PI * 2), 2, chamber(0, 0).p, chamber(Math.PI, 0).p);
  const ends = model.apices.filter((a, i, all) => all.findIndex((o) => Math.hypot(o[0] - a[0], o[1] - a[1], o[2] - a[2]) < 0.5) === i);
  const canal = PULP * (ends.length > 1 ? 0.5 : 0.75);
  for (const apex of ends) {
    // Start under the chamber, on the apex's side of it, and stop short of the tip.
    const from: Vec3 = [apex[0] * 0.3, apex[1] * 0.3, 0];
    const to: Vec3 = [lerp(from[0], apex[0], 0.9), lerp(from[1], apex[1], 0.9), apex[2] * 0.9];
    addRoot(b, from, to, (w / 2) * canal, (d / 2) * canal, [0, 0, 0], false, 1, true, 2);
  }
  const pulp = b.build();

  const first = pulp.vertices.length / VERTEX_SIZE;
  const vertices = new Float32Array(pulp.vertices.length + shell.vertices.length);
  vertices.set(pulp.vertices);
  vertices.set(shell.vertices, pulp.vertices.length);
  const indices = new Uint16Array(pulp.indices.length + shell.indices.length);
  indices.set(pulp.indices);
  for (let i = 0; i < shell.indices.length; i++) indices[pulp.indices.length + i] = shell.indices[i] + first;
  return { vertices, indices };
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
