#!/usr/bin/env node
// Turns the scanned tooth shapes into the data file the 3D tooth chart reads.
//
//   node scripts/convert-teeth-model.mjs <teeth-1.bin> [--stats]
//
// The source is the gzip-packed model from visualizebiology.com's teeth chart:
// CT-based tooth models by the University of Dundee School of Dentistry
// (https://sketchfab.com/DundeeDental, CC BY 4.0), scaled to textbook averages
// and simplified. Only the 16 permanent tooth shapes are taken (one per tooth
// type and arch; the right side mirrors the left). The skull is left out.
//
// Each tooth is turned into the chart's own frame (millimetres; +x away from
// the midline, +y towards the cheek or lip, +z towards the biting surface,
// z = 0 where crown meets root) and written compactly:
//
//   u16 vertices, u16 triangles, 3 x f32 box minimum, 3 x f32 box size,
//   u8: 1 when each triangle's last two corners must be swapped to face outwards,
//   per axis: every vertex's position in the box (0 to 4095), as the zig-zag
//     varint of its difference from the vertex before,
//   one bit per vertex: 1 crown, 0 root (lowest bit first),
//   per corner: varint of (highest vertex seen so far, plus one) - vertex.
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const [source, flag] = process.argv.slice(2);
if (!source) {
  console.error("Usage: node scripts/convert-teeth-model.mjs <teeth-1.bin> [--stats]");
  process.exit(1);
}

const raw = gunzipSync(readFileSync(source));
const dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
if (raw.subarray(0, 4).toString("latin1") !== "VBTC") throw new Error("Not a teeth model file");
const partCount = dv.getUint32(8, true);
const headerLength = dv.getUint32(12, true);
const header = JSON.parse(raw.subarray(16, 16 + headerLength).toString("utf8"));

// Read every part: id, counts, box, positions, crown flags, triangles.
const parts = {};
let o = 16 + headerLength;
for (let p = 0; p < partCount; p++) {
  const idLength = dv.getUint8(o); o += 1;
  const id = raw.subarray(o, o + idLength).toString("latin1"); o += idLength;
  const nv = dv.getUint32(o, true), nt = dv.getUint32(o + 4, true), hasTissue = dv.getUint8(o + 8); o += 9;
  const min = [0, 1, 2].map((k) => dv.getFloat32(o + k * 4, true)); o += 12;
  const size = [0, 1, 2].map((k) => dv.getFloat32(o + k * 4, true)); o += 12;
  const pos = new Float64Array(nv * 3);
  for (let k = 0; k < 3; k++) {
    let q = 0;
    for (let i = 0; i < nv; i++) { q = (q + dv.getUint16(o, true)) & 0xffff; o += 2; pos[i * 3 + k] = min[k] + (q * size[k]) / 65535; }
  }
  let tissue = null;
  if (hasTissue) { tissue = raw.subarray(o, o + nv); o += nv; }
  const idx = new Uint16Array(nt * 3);
  let high = 0;
  for (let j = 0; j < nt * 3; j++) { const v = (high - dv.getUint16(o, true)) & 0xffff; o += 2; idx[j] = v; if (v === high) high++; }
  parts[id] = { nv, nt, pos, tissue, idx };
}

/** Positions are stored to 1/4095 of the box: about 6 micrometres. */
const STEPS = 4095;

const varint = (out, v) => { while (v > 127) { out.push((v & 127) | 128); v >>>= 7; } out.push(v); };

function convert(id, arch) {
  const part = parts[id];
  if (!part || !part.tissue) throw new Error(`Tooth ${id} is missing from the model`);
  const { nv, nt } = part;
  // Source frame: y up the tooth, z towards the face, x along the arch
  // (away from the midline on a lower left tooth, towards it on an upper one).
  const pos = new Float64Array(nv * 3);
  for (let i = 0; i < nv; i++) {
    pos[i * 3] = (arch === "upper" ? -1 : 1) * part.pos[i * 3];
    pos[i * 3 + 1] = part.pos[i * 3 + 2];
    pos[i * 3 + 2] = part.pos[i * 3 + 1];
  }
  // The source marks the lower canine's crown 2.5 mm too long (13.5 mm, as long
  // as its root), so it stood well above its neighbours. Sink it to the textbook
  // 11 mm crown and 16 mm root, and mark what is now below the gum line as root.
  const sink = id === "pl3" ? 2.5 : 0;
  const tissue = Uint8Array.from(part.tissue);
  if (sink) for (let i = 0; i < nv; i++) { pos[i * 3 + 2] -= sink; if (pos[i * 3 + 2] < 0) tissue[i] = 0; }
  const idx = Uint16Array.from(part.idx);
  // Every triangle must face outwards: a closed shape wound the wrong way has negative volume.
  let volume = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    volume += pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1])
      - pos[a + 1] * (pos[b] * pos[c + 2] - pos[b + 2] * pos[c])
      + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]);
  }
  // The triangle list is packed in its own order, so a flag asks the reader to turn each one over.
  const flip = volume < 0;

  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < nv * 3; i++) { min[i % 3] = Math.min(min[i % 3], pos[i]); max[i % 3] = Math.max(max[i % 3], pos[i]); }
  const size = max.map((m, k) => m - min[k]);

  const head = Buffer.alloc(29);
  head.writeUInt8(flip ? 1 : 0, 28);
  head.writeUInt16LE(nv, 0); head.writeUInt16LE(nt, 2);
  for (let k = 0; k < 3; k++) { head.writeFloatLE(min[k], 4 + k * 4); head.writeFloatLE(size[k], 16 + k * 4); }
  const body = [];
  for (let k = 0; k < 3; k++) {
    let last = 0;
    for (let i = 0; i < nv; i++) {
      const q = Math.round(((pos[i * 3 + k] - min[k]) / size[k]) * STEPS);
      const d = q - last; last = q;
      varint(body, d < 0 ? -d * 2 - 1 : d * 2);
    }
  }
  for (let i = 0; i < nv; i += 8) {
    let byte = 0;
    for (let b = 0; b < 8 && i + b < nv; b++) if (tissue[i + b]) byte |= 1 << b;
    body.push(byte);
  }
  let high = 0;
  for (const v of idx) {
    const d = high - v;
    if (d < 0) throw new Error(`Tooth ${id}: vertex ${v} used before vertex ${high}`);
    varint(body, d);
    if (v === high) high++;
  }
  const info = header.teeth[id];
  return {
    data: Buffer.concat([head, Buffer.from(body)]).toString("base64"),
    nv, nt,
    w: size[0], d: size[1], h: max[2], root: -min[2],
    apices: info.apices.map(([x, y, z]) => [(arch === "upper" ? -1 : 1) * x, z, y - sink]),
  };
}

const round = (v) => Math.round(v * 100) / 100;
const lines = [];
let bytes = 0;
for (const arch of ["upper", "lower"]) {
  for (let type = 1; type <= 8; type++) {
    const t = convert(`p${arch[0]}${type}`, arch);
    bytes += t.data.length;
    if (flag === "--stats") console.log(arch, type, t.nv, t.nt, "w", round(t.w), "d", round(t.d), "h", round(t.h), "root", round(t.root), "chars", t.data.length);
    lines.push(`  ${arch}${type}: { apices: ${JSON.stringify(t.apices.map((a) => a.map(round)))}, data: "${t.data}" },`);
  }
}

const file = join(dirname(fileURLToPath(import.meta.url)), "../src/features/records/tooth-3d/tooth-model-data.ts");
writeFileSync(file, `// Written by scripts/convert-teeth-model.mjs: do not edit by hand.
//
// The shapes of the 16 permanent tooth types, from CT-based tooth models by the
// University of Dundee School of Dentistry (https://sketchfab.com/DundeeDental),
// licensed CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Changes:
// scaled to textbook average sizes and simplified (as published on
// visualizebiology.com), then repacked for this app. The licence asks for this
// credit wherever the model is shown: see TOOTH_MODEL_CREDIT.

export const TOOTH_MODEL_CREDIT = "3D teeth: University of Dundee School of Dentistry, CC BY 4.0, adapted";

/** Per tooth type: where each root ends (mm, in the tooth's own frame) and its packed shape. */
export const TOOTH_MODEL: Record<string, { apices: [number, number, number][]; data: string }> = {
${lines.join("\n")}
};
`);
console.log(`Wrote ${file}: 16 teeth, ${Math.round(bytes / 1024)} KB of shape data`);
