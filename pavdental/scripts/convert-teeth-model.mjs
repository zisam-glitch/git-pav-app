#!/usr/bin/env node
// Turns the teeth chart model into the data file the 3D tooth chart reads.
//
//   node scripts/convert-teeth-model.mjs <teeth-chart-adult.glb> [--stats]
//
// The source is the adult model exported from visualizebiology.com's teeth
// chart. Its own metadata gives the licence: teeth by the University of Dundee
// School of Dentistry (https://sketchfab.com/DundeeDental), skull and jaws from
// BodyParts3D (DBCLS), both CC BY 4.0. Taken from it:
//   - the 16 tooth shapes of the left side (the right side mirrors them),
//   - where each of the 32 teeth sits and how it leans,
//   - the hinge the lower jaw opens about,
//   - the skull (every cranial and upper jaw bone, as one still shape) and the
//     lower jaw with the hyoid (one shape, which turns about the hinge).
//
// A tooth is stored in the chart's own frame (millimetres; +x away from the
// midline, +y towards the cheek or lip, +z towards the biting surface, z = 0
// where crown meets root). Bones are stored where they sit in the head (+x the
// patient's left, +y up, +z forwards, the origin in the middle of the bite).
// Every shape is packed the same way:
//
//   u16 vertices, u16 triangles, 3 x f32 box minimum, 3 x f32 box size,
//   u8: bit 0 set when each triangle's last two corners must be swapped to face
//     outwards, bit 1 set when positions are coarse (0 to 1023, not 0 to 4095),
//   per axis: every vertex's position in the box, as the zig-zag
//     varint of its difference from the vertex before,
//   one bit per vertex: 1 crown, 0 root (lowest bit first),
//   per corner: varint of (number of vertices met so far) - vertex.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const [source, flag] = process.argv.slice(2);
if (!source) {
  console.error("Usage: node scripts/convert-teeth-model.mjs <teeth-chart-adult.glb> [--stats]");
  process.exit(1);
}

// ── Read the glTF binary: a JSON chunk, then one buffer. ──
const file = readFileSync(source);
if (file.subarray(0, 4).toString("latin1") !== "glTF") throw new Error("Not a .glb file");
const jsonLength = file.readUInt32LE(12);
const gltf = JSON.parse(file.subarray(20, 20 + jsonLength).toString("utf8"));
const bin = file.subarray(20 + jsonLength + 8);

const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const READ = {
  5120: [1, (o) => bin.readInt8(o), 127], 5121: [1, (o) => bin.readUInt8(o), 255],
  5122: [2, (o) => bin.readInt16LE(o), 32767], 5123: [2, (o) => bin.readUInt16LE(o), 65535],
  5125: [4, (o) => bin.readUInt32LE(o), 1], 5126: [4, (o) => bin.readFloatLE(o), 1],
};
function accessor(index) {
  const a = gltf.accessors[index], view = gltf.bufferViews[a.bufferView];
  const n = SIZE[a.type], [bytes, read, max] = READ[a.componentType];
  const stride = view.byteStride || n * bytes;
  const start = (view.byteOffset || 0) + (a.byteOffset || 0);
  const out = new Float64Array(a.count * n);
  for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) {
    const v = read(start + i * stride + k * bytes);
    out[i * n + k] = a.normalized ? v / max : v;
  }
  return out;
}
function meshOf(node) {
  const p = gltf.meshes[node.mesh].primitives[0];
  return {
    pos: accessor(p.attributes.POSITION),
    colour: p.attributes.COLOR_0 === undefined ? null : accessor(p.attributes.COLOR_0),
    colourSize: p.attributes.COLOR_0 === undefined ? 0 : SIZE[gltf.accessors[p.attributes.COLOR_0].type],
    idx: Array.from(accessor(p.indices)),
  };
}
const nodeNamed = (name) => {
  const n = gltf.nodes.find((x) => x.name === name);
  if (!n) throw new Error(`The model has no "${name}"`);
  return n;
};

// ── Pack one shape. ──
const STEPS = 4095, COARSE_STEPS = 1023;
const varint = (out, v) => { while (v > 127) { out.push((v & 127) | 128); v >>>= 7; } out.push(v); };

/** `pos` in millimetres, `crown` one flag per vertex, `idx` triangles. `closed` shapes are turned to face outwards. */
function pack(posIn, crownIn, idxIn, closed, coarse = false) {
  const steps = coarse ? COARSE_STEPS : STEPS;
  // Number the vertices in the order the triangles first use them, which the corner coding needs.
  const order = new Map();
  for (const v of idxIn) if (!order.has(v)) order.set(v, order.size);
  const nv = order.size, nt = idxIn.length / 3;
  if (nv > 65535) throw new Error("A shape has too many vertices for 16-bit corners");
  const pos = new Float64Array(nv * 3), crown = new Uint8Array(nv);
  for (const [from, to] of order) {
    for (let k = 0; k < 3; k++) pos[to * 3 + k] = posIn[from * 3 + k];
    crown[to] = crownIn ? crownIn[from] : 0;
  }
  const idx = idxIn.map((v) => order.get(v));

  // A closed shape wound the wrong way has negative volume.
  let volume = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    volume += pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1])
      - pos[a + 1] * (pos[b] * pos[c + 2] - pos[b + 2] * pos[c])
      + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]);
  }
  const flip = closed && volume < 0;

  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < nv * 3; i++) { min[i % 3] = Math.min(min[i % 3], pos[i]); max[i % 3] = Math.max(max[i % 3], pos[i]); }
  const size = max.map((m, k) => m - min[k]);

  const head = Buffer.alloc(29);
  head.writeUInt16LE(nv, 0); head.writeUInt16LE(nt, 2);
  for (let k = 0; k < 3; k++) { head.writeFloatLE(min[k], 4 + k * 4); head.writeFloatLE(size[k], 16 + k * 4); }
  head.writeUInt8((flip ? 1 : 0) | (coarse ? 2 : 0), 28);
  const body = [];
  for (let k = 0; k < 3; k++) {
    let last = 0;
    for (let i = 0; i < nv; i++) {
      const q = Math.round(((pos[i * 3 + k] - min[k]) / size[k]) * steps);
      const d = q - last; last = q;
      varint(body, d < 0 ? -d * 2 - 1 : d * 2);
    }
  }
  for (let i = 0; i < nv; i += 8) {
    let byte = 0;
    for (let b = 0; b < 8 && i + b < nv; b++) if (crown[i + b]) byte |= 1 << b;
    body.push(byte);
  }
  let met = 0;
  for (const v of idx) { varint(body, met - v); if (v === met) met++; }
  return { data: Buffer.concat([head, Buffer.from(body)]).toString("base64"), nv, nt, min, max, size };
}

// ── Teeth. ──
// The model's tooth frame: y up the tooth, z towards the face, x along the arch
// (away from the midline on a lower left tooth, towards it on an upper left one).
// `toChart` turns a point of it into the chart's frame.
const toChart = (arch, [x, y, z]) => [(arch === "upper" ? -1 : 1) * x, z, y];
// The source marks the lower canine's crown 2.5 mm too long (13.5 mm, as long as its root).
const CROWN_FROM = { lower3: 2.5 };

const round = (v, places = 100) => Math.round(v * places) / places;
const stats = flag === "--stats";
const shapeLines = [], apexLines = [];

/** Where each root ends: the points lower than everything around them, deep in the root. */
function rootEnds(pos, idx) {
  const count = pos.length / 3;
  let lowestNear = Float64Array.from({ length: count }, (_, i) => pos[i * 3 + 2]);
  // Three steps out along the triangles' edges.
  for (let pass = 0; pass < 3; pass++) {
    const next = Float64Array.from(lowestNear);
    for (let t = 0; t < idx.length; t += 3) {
      const low = Math.min(lowestNear[idx[t]], lowestNear[idx[t + 1]], lowestNear[idx[t + 2]]);
      for (let k = 0; k < 3; k++) next[idx[t + k]] = Math.min(next[idx[t + k]], low);
    }
    lowestNear = next;
  }
  let deepest = 0;
  for (let i = 0; i < count; i++) deepest = Math.min(deepest, pos[i * 3 + 2]);
  const ends = [];
  for (let i = 0; i < count; i++) {
    const z = pos[i * 3 + 2];
    if (z > lowestNear[i] + 1e-9 || z > deepest * 0.55) continue;
    const near = ends.findIndex((e) => Math.hypot(e[0] - pos[i * 3], e[1] - pos[i * 3 + 1]) < 2.5);
    if (near < 0) ends.push([pos[i * 3], pos[i * 3 + 1], z]);
    else if (z < ends[near][2]) ends[near] = [pos[i * 3], pos[i * 3 + 1], z];
  }
  return ends;
}
let chars = 0;
for (const arch of ["upper", "lower"]) {
  for (let type = 1; type <= 8; type++) {
    const key = `${arch}${type}`;
    const fdi = `${arch === "upper" ? 2 : 3}${type}`;
    const node = gltf.nodes.find((n) => n.extras && n.extras.FDI === fdi);
    if (!node) throw new Error(`The model has no tooth ${fdi}`);
    const m = meshOf(node);
    if (!m.colour) throw new Error(`Tooth ${fdi} has no tissue colours`);
    const count = m.pos.length / 3;
    const pos = new Float64Array(count * 3), crown = new Uint8Array(count);
    for (let i = 0; i < count; i++) {
      const y = m.pos[i * 3 + 1] * 1000;
      pos.set(toChart(arch, [m.pos[i * 3] * 1000, y, m.pos[i * 3 + 2] * 1000]), i * 3);
      // Enamel is painted near-white and the root a deeper yellow: tell them apart by how blue the vertex is.
      const r = m.colour[i * m.colourSize], b = m.colour[i * m.colourSize + 2];
      crown[i] = b / r > 0.5 && y >= (CROWN_FROM[key] || 0) ? 1 : 0;
    }
    const s = pack(pos, crown, m.idx, true);
    chars += s.data.length;
    apexLines.push(`  ${key}: ${JSON.stringify(rootEnds(pos, m.idx).map((e) => e.map((v) => round(v))))},`);
    if (stats) console.log(key, s.nv, s.nt, "w", round(s.size[0]), "d", round(s.size[1]), "h", round(s.max[2]), "root", round(-s.min[2]), "crown share", round(crown.reduce((a, b) => a + b, 0) / count));
    shapeLines.push(`  ${key}: "${s.data}",`);
  }
}

// ── Where each tooth sits. ──
function rotation([x, y, z, w]) {
  return [
    [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
    [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
    [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
  ];
}
const placeLines = [];
for (const node of gltf.nodes) {
  if (!node.extras || !node.extras.FDI) continue;
  const fdi = node.extras.FDI, universal = Number(node.extras.Universal);
  const arch = fdi[0] === "1" || fdi[0] === "2" ? "upper" : "lower";
  const right = fdi[0] === "1" || fdi[0] === "4";
  const R = rotation(node.rotation || [0, 0, 0, 1]);
  // The chart's axes for this tooth, as the model's: a right tooth is the mirror image of the left one.
  const side = right ? -1 : 1;
  const axes = [
    [(arch === "upper" ? -1 : 1) * side, 0, 0], // chart x: along the arch
    [0, 0, 1], // chart y: towards the face
    [0, 1, 0], // chart z: up the tooth
  ];
  const columns = axes.map((a) => R.map((row) => round(row[0] * a[0] + row[1] * a[1] + row[2] * a[2], 10000)));
  const origin = node.translation.map((v) => round(v * 1000));
  placeLines[universal] = `  [${[...columns.flat(), ...origin].join(", ")}], // ${universal}: ${node.name}`;
}
for (let n = 1; n <= 32; n++) if (!placeLines[n]) throw new Error(`The model has no tooth with Universal number ${n}`);

const hinge = nodeNamed("Lower jaw hinge").translation.map((v) => round(v * 1000));

// ── Bones. ──
function bones(names) {
  const pos = [], idx = [];
  for (const name of names) {
    const m = meshOf(nodeNamed(name));
    const first = pos.length / 3;
    for (const v of m.pos) pos.push(v * 1000);
    for (const v of m.idx) idx.push(v + first);
  }
  // Bone is a see-through backdrop, so a quarter of a millimetre is fine enough.
  const s = pack(pos, null, idx, false, true);
  chars += s.data.length;
  if (stats) console.log(names.length, "bones", s.nv, s.nt, s.min.map((v) => round(v)), s.max.map((v) => round(v)));
  return s.data;
}
const group = (name) => nodeNamed(name).children.map((i) => gltf.nodes[i].name);
const upperBone = bones(group("Cranial and upper jaw bones"));
const lowerBone = bones(group("Lower jaw and hyoid bones"));

const out = join(dirname(fileURLToPath(import.meta.url)), "../src/features/records/tooth-3d/tooth-model-data.ts");
writeFileSync(out, `// Written by scripts/convert-teeth-model.mjs: do not edit by hand.
//
// The adult teeth and skull of the teeth chart model published by
// visualizebiology.com (https://visualizebiology.com/tools/teeth-chart/), which
// is licensed CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/):
//   teeth: CT-based tooth models by the University of Dundee School of Dentistry
//     (https://sketchfab.com/DundeeDental), scaled to textbook average sizes,
//     simplified, mirrored for the right side and placed on the arch;
//   skull and jaws: BodyParts3D, The Database Center for Life Science (DBCLS).
// Changes here: repacked for this app, the bones joined into two shapes.
// The licence asks for this credit wherever the model is shown: see TOOTH_MODEL_CREDIT.

export const TOOTH_MODEL_CREDIT = "3D model: teeth by University of Dundee School of Dentistry, skull by BodyParts3D (DBCLS). CC BY 4.0, adapted.";

/** The packed shape of each tooth type of the left side, by arch and type (1 central incisor to 8 third molar). */
export const TOOTH_SHAPES: Record<string, string> = {
${shapeLines.join("\n")}
};

/** Where each root of a tooth type ends (mm, in the tooth's own frame). */
export const TOOTH_ROOT_ENDS: Record<string, [number, number, number][]> = {
${apexLines.join("\n")}
};

/**
 * Where each tooth sits with the mouth closed, by Universal number (index 0 is unused).
 * Twelve numbers: the tooth's x, y and z axes, then its origin, in the head's frame (mm).
 */
export const TOOTH_PLACEMENTS: readonly (readonly number[])[] = [
  [],
${placeLines.slice(1).join("\n")}
];

/** A point on the axis the lower jaw turns about (the axis runs left to right). */
export const JAW_HINGE: readonly [number, number, number] = [${hinge.join(", ")}];

/** The skull and the lower jaw (with the hyoid), packed like the teeth, in the head's frame. */
export const UPPER_BONE = "${upperBone}";
export const LOWER_BONE = "${lowerBone}";
`);
console.log(`Wrote ${out}: ${Math.round(chars / 1024)} KB of shape data`);
