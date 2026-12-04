import {
  add, clamp, dot, lerp, lerp3, lookAt, multiply, normalize, perspective, scale, sub, transformDir, transformPoint,
  type Mat4, type Vec3,
} from "./mat";
import { buildJaw, type Jaw, type ToothPlacement } from "./jaw-layout";
import { CROWN_CENTRE, VERTEX_SIZE, buildToothMesh, type MeshData } from "./tooth-mesh";

// Draws the mouth with plain WebGL 1 calls, so it runs on expo-gl's context
// (and in a browser) without a 3D library. One mesh per tooth type is shared
// by the left and right side; each tooth is one draw call.

/** Surfaces in the order the shader reads them. */
export const SURFACES = ["occlusal", "mesial", "distal", "buccal", "lingual"] as const;

export interface ToothLook {
  /** Crown colour. */
  base: Vec3;
  /** 0 matte to 1 glossy enamel. */
  gloss: number;
  /** Drawn as a faint outline: a missing tooth. */
  ghost: boolean;
  /** Colour per surface (see SURFACES); null leaves the surface as the base colour. */
  surfaces: (Vec3 | null)[];
}

export interface RendererColors {
  background: Vec3;
  /** The jaw ridge that holds the teeth. */
  bone: Vec3;
  root: Vec3;
  highlight: Vec3;
  /** Lines of the paper grid behind the model. */
  grid: Vec3;
  /** Scan lines on the model itself. */
  ink: Vec3;
}

interface GlMesh { vbo: WebGLBuffer; ibo: WebGLBuffer; count: number }
interface Pose { yaw: number; pitch: number; dist: number; target: Vec3 }

const VERT = `
attribute vec3 aPos;
attribute vec3 aNormal;
attribute vec2 aAux;
uniform mat4 uViewProj;
uniform mat4 uModel;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vLocalNormal;
varying vec3 vLocal;
varying vec2 vAux;
void main() {
  vec4 world = uModel * vec4(aPos, 1.0);
  vWorld = world.xyz;
  // Placements only rotate and mirror, so the model matrix also turns normals.
  vNormal = mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz) * aNormal;
  vLocalNormal = aNormal;
  vLocal = aPos;
  vAux = aAux;
  gl_Position = uViewProj * world;
}`;

// The fragment shader comes in two builds: with screen-space derivatives the
// scan lines keep one width at any zoom; without them (a device that lacks the
// extension) they are measured in millimetres instead.
const FRAG = (derivatives: boolean) => `${derivatives ? "#extension GL_OES_standard_derivatives : enable\n#define DERIVATIVES 1\n" : ""}
precision highp float;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vLocalNormal;
varying vec3 vLocal;
varying vec2 vAux;
uniform vec3 uEye;
uniform vec3 uKey;
uniform vec3 uBase;
uniform vec3 uRoot;
uniform vec3 uPaper;
uniform vec3 uInk;
uniform vec4 uSurface[5];
uniform float uGloss;
uniform float uAlpha;
uniform float uGhost;
uniform float uJaw;
uniform float uPixel;
uniform vec4 uRim;

// 1 on a grid line, 0 between lines. \`coord\` counts cells; \`unit\` is one cell in millimetres.
float gridLine(float coord, float unit) {
  float d = abs(fract(coord - 0.5) - 0.5);
#ifdef DERIVATIVES
  float w = fwidth(coord);
#else
  float w = uPixel / unit;
#endif
  float line = 1.0 - smoothstep(w * 0.6, w * 1.6, d);
  // Lines too close to tell apart fade out instead of filling in.
  return line * (1.0 - smoothstep(0.1, 0.34, w));
}

void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(uEye - vWorld);
  vec3 ln = normalize(vLocalNormal);
  float crown = 1.0 - step(0.5, vAux.x);
  float pulp = step(1.5, vAux.x);

  vec3 albedo = uBase;
  float top = smoothstep(0.45, 0.85, ln.z);
  float side = 1.0 - top;
  albedo = mix(albedo, uSurface[0].rgb, uSurface[0].a * top);
  albedo = mix(albedo, uSurface[1].rgb, uSurface[1].a * side * smoothstep(0.35, 0.8, -ln.x));
  albedo = mix(albedo, uSurface[2].rgb, uSurface[2].a * side * smoothstep(0.35, 0.8, ln.x));
  albedo = mix(albedo, uSurface[3].rgb, uSurface[3].a * side * smoothstep(0.35, 0.8, ln.y));
  albedo = mix(albedo, uSurface[4].rgb, uSurface[4].a * side * smoothstep(0.35, 0.8, -ln.y));
  albedo = mix(uRoot, albedo, crown);

  // A scan grid follows each surface: rings up the tooth and lines round it,
  // or a square grid through the jaw.
  float tooth = max(gridLine(vLocal.z, 1.0), gridLine(atan(vLocal.y, vLocal.x) * 3.8197, 1.2));
  float jaw = max(gridLine(vLocal.y / 2.0, 2.0), max(gridLine(vLocal.x / 2.0, 2.0), gridLine(vLocal.z / 2.0, 2.0)));
  float grid = mix(tooth, jaw, uJaw) * (1.0 - pulp);

  // X-ray shading on white paper: a surface is pale where it faces the viewer
  // and dense where it turns away, so every tooth reads by its outline.
  float ndv = abs(dot(n, v));
  float fres = pow(1.0 - ndv, 1.6);
  float key = dot(n, uKey) * 0.5 + 0.5;
  vec3 colour = mix(mix(uPaper, albedo, 0.62), albedo * 0.5, fres);
  colour *= 0.88 + 0.12 * key;
  // Grooves between the cusps read darker.
  colour *= mix(0.7, 1.0, vAux.y);
  vec3 h = normalize(uKey + v);
  colour += uGloss * crown * 0.25 * pow(max(dot(n, h), 0.0), 48.0);
  colour = mix(colour, uInk, grid * mix(0.5, 0.6, uJaw));
  colour = mix(colour, mix(albedo * 0.45, uInk, 0.35), pulp);
  colour = mix(colour, uRim.rgb, uRim.a * (0.3 + 0.7 * fres));

  float shell = mix(mix(0.6, 0.97, fres), 0.92, pulp);
  float faint = mix(0.1 + 0.85 * fres, 0.5, pulp * 0.5) + 0.3 * grid;
  float alpha = uAlpha * mix(max(shell, 0.9 * grid), faint, uGhost);
  gl_FragColor = vec4(colour, clamp(alpha, 0.0, 1.0));
}`;

// The paper behind the model: a fine grid with a heavier line every fifth cell.
const PAPER_VERT = `
attribute vec2 aCorner;
void main() { gl_Position = vec4(aCorner, 0.0, 1.0); }`;

const PAPER_FRAG = `
precision highp float;
uniform vec3 uPaper;
uniform vec3 uLine;
uniform vec2 uCentre;
uniform float uCell;
uniform float uStroke;
float lines(vec2 p, float cell) {
  vec2 d = abs(fract(p / cell - 0.5) - 0.5) * cell;
  return 1.0 - smoothstep(uStroke * 0.5, uStroke * 0.5 + 1.0, min(d.x, d.y));
}
void main() {
  vec2 p = gl_FragCoord.xy - uCentre;
  float ink = max(0.4 * lines(p, uCell), 0.85 * lines(p, uCell * 5.0));
  gl_FragColor = vec4(mix(uPaper, uLine, ink), 1.0);
}`;

const FOV = (28 * Math.PI) / 180;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function angleLerp(a: number, b: number, t: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export class JawRenderer {
  readonly jaw: Jaw = buildJaw();
  private gl: WebGLRenderingContext;
  private program: WebGLProgram;
  private paper: { program: WebGLProgram; corner: number; vbo: WebGLBuffer; uniforms: Record<string, WebGLUniformLocation | null> };
  private attrs: { pos: number; normal: number; aux: number };
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private toothMeshes = new Map<string, GlMesh>();
  private gumMeshes: GlMesh[] = [];
  private looks: ToothLook[] = [];
  private colors: RendererColors;
  private width = 1;
  private height = 1;

  private pose: Pose;
  private from: Pose;
  private to: Pose;
  private tweenStart = -1;
  private tweenLength = 0;
  /** 0 the whole mouth, 1 one tooth in focus. */
  private focus = 0;
  private focusFrom = 0;
  private focusTo = 0;
  private focused: number | null = null;
  private selected: number | null = null;
  private dirty = true;

  constructor(gl: WebGLRenderingContext, width: number, height: number, colors: RendererColors) {
    this.gl = gl;
    this.colors = colors;
    // Derivatives are an extension in WebGL 1; fall back to the plain build without them.
    let program: WebGLProgram | null = null;
    if (gl.getExtension("OES_standard_derivatives")) {
      try { program = this.link(VERT, FRAG(true)); } catch { program = null; }
    }
    this.program = program ?? this.link(VERT, FRAG(false));
    const paper = this.link(PAPER_VERT, PAPER_FRAG);
    const vbo = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    this.paper = { program: paper, corner: gl.getAttribLocation(paper, "aCorner"), vbo, uniforms: {} };
    for (const name of ["uPaper", "uLine", "uCentre", "uCell", "uStroke"]) this.paper.uniforms[name] = gl.getUniformLocation(paper, name);
    this.attrs = {
      pos: gl.getAttribLocation(this.program, "aPos"),
      normal: gl.getAttribLocation(this.program, "aNormal"),
      aux: gl.getAttribLocation(this.program, "aAux"),
    };
    for (const name of ["uViewProj", "uModel", "uEye", "uKey", "uBase", "uRoot", "uGloss", "uAlpha", "uGhost", "uRim", "uPaper", "uInk", "uJaw", "uPixel"]) {
      this.uniforms[name] = gl.getUniformLocation(this.program, name);
    }
    for (let i = 0; i < 5; i++) this.uniforms[`uSurface${i}`] = gl.getUniformLocation(this.program, `uSurface[${i}]`);

    for (const arch of ["upper", "lower"] as const) {
      for (let type = 1; type <= 8; type++) this.toothMeshes.set(`${arch}${type}`, this.upload(buildToothMesh(arch, type)));
    }
    this.gumMeshes = this.jaw.gums.map((g) => this.upload(g.mesh));
    this.resize(width, height);
    this.pose = this.overview();
    this.from = this.pose;
    this.to = this.pose;
  }

  private link(vertex: string, fragment: string): WebGLProgram {
    const gl = this.gl;
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(`Tooth model shader: ${gl.getShaderInfoLog(shader)}`);
      return shader;
    };
    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl.VERTEX_SHADER, vertex));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`Tooth model program: ${gl.getProgramInfoLog(program)}`);
    return program;
  }

  private upload(mesh: MeshData): GlMesh {
    const gl = this.gl;
    const vbo = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
    const ibo = gl.createBuffer()!;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
    return { vbo, ibo, count: mesh.indices.length };
  }

  resize(width: number, height: number) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.dirty = true;
  }

  /** The whole mouth, seen from the front and a little above the bite. */
  private overview(): Pose {
    const { centre, radius } = this.jaw;
    const aspect = this.width / this.height;
    // The front teeth are nearer than the centre, so leave room for perspective,
    // and a little more below for the hint that sits on the panel's bottom edge.
    const fit = radius / Math.tan(FOV / 2) / Math.min(1, aspect);
    return { yaw: 0, pitch: 0.06, dist: fit * 1.42, target: [centre[0], centre[1] - radius * 0.07, centre[2]] };
  }

  private toothPose(t: ToothPlacement): Pose {
    const size = t.spec.h + t.spec.root;
    const yaw = clamp(Math.atan2(t.outward[0], t.outward[2]), -1.75, 1.75);
    return {
      yaw,
      pitch: t.arch === "upper" ? -0.2 : 0.26,
      dist: ((size / 2) * 1.5) / Math.tan(FOV / 2),
      target: t.centre,
    };
  }

  setLooks(looks: ToothLook[]) {
    this.looks = looks;
    this.dirty = true;
  }

  /** Rings the chosen tooth in the overview. */
  setSelected(universal: number | null) {
    if (this.selected === universal) return;
    this.selected = universal;
    this.dirty = true;
  }

  /** Fly to one tooth, or back out to the whole mouth with null. */
  focusOn(universal: number | null, animate = true) {
    const tooth = universal ? this.jaw.teeth[universal - 1] : undefined;
    if (tooth) this.focused = tooth.universal;
    this.from = { ...this.pose };
    this.to = tooth ? this.toothPose(tooth) : this.overview();
    this.focusFrom = this.focus;
    this.focusTo = tooth ? 1 : 0;
    this.tweenLength = animate ? 820 : 0;
    this.tweenStart = -1;
    if (!animate) {
      this.pose = { ...this.to };
      this.focus = this.focusTo;
      if (!tooth) this.focused = null;
    }
    this.dirty = true;
  }

  get isFocused(): boolean {
    return this.focusTo === 1;
  }

  /** Turn the model by a drag, in points. */
  rotateBy(dx: number, dy: number) {
    this.settle();
    this.pose.yaw -= dx * 0.009;
    this.pose.pitch = clamp(this.pose.pitch + dy * 0.009, -1.35, 1.35);
    this.dirty = true;
  }

  /** Pinch: a factor above 1 moves closer. */
  zoomBy(factor: number) {
    this.settle();
    const base = this.focusTo ? this.to.dist : this.overview().dist;
    this.pose.dist = clamp(this.pose.dist / factor, base * 0.45, base * 1.5);
    this.dirty = true;
  }

  /** Jump to the end of a running camera move. */
  finishMove() {
    if (this.tweenLength === 0) return;
    this.pose = { ...this.to };
    this.settle();
    this.dirty = true;
  }

  /** A gesture takes over from a running camera move. */
  private settle() {
    if (this.tweenLength === 0) return;
    this.tweenLength = 0;
    this.focus = this.focusTo;
    if (!this.focusTo) this.focused = null;
  }

  private camera(): { eye: Vec3; view: Mat4; viewProj: Mat4 } {
    const { yaw, pitch, dist, target } = this.pose;
    const dir: Vec3 = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    const eye = add(target, scale(dir, dist));
    const view = lookAt(eye, target, [0, 1, 0]);
    const proj = perspective(FOV, this.width / this.height, Math.max(1, dist * 0.1), dist * 4 + 200);
    return { eye, view, viewProj: multiply(proj, view) };
  }

  /** The tooth under a touch, or null. x and y run 0..1 from the top left of the view. */
  pick(x: number, y: number): number | null {
    const { eye, view } = this.camera();
    // Rebuild the camera axes from the view matrix rows.
    const right: Vec3 = [view[0], view[4], view[8]];
    const up: Vec3 = [view[1], view[5], view[9]];
    const back: Vec3 = [view[2], view[6], view[10]];
    const tan = Math.tan(FOV / 2);
    const px = (x * 2 - 1) * tan * (this.width / this.height);
    const py = (1 - y * 2) * tan;
    const dir = normalize(sub(add(scale(right, px), scale(up, py)), back));

    let best: number | null = null;
    let bestT = Infinity;
    for (const t of this.jaw.teeth) {
      // Test against the crown as an ellipsoid, in the tooth's own space.
      const o = transformPoint(t.inverse, eye);
      const d = transformDir(t.inverse, dir);
      const r: Vec3 = [(t.spec.w / 2) * 1.08, (t.spec.d / 2) * 1.08, t.spec.h * (1 - CROWN_CENTRE) * 1.08];
      const oc: Vec3 = [o[0] / r[0], o[1] / r[1], (o[2] - t.spec.h * CROWN_CENTRE) / r[2]];
      const dc: Vec3 = [d[0] / r[0], d[1] / r[1], d[2] / r[2]];
      const a = dot(dc, dc), b = 2 * dot(oc, dc), c = dot(oc, oc) - 1;
      const disc = b * b - 4 * a * c;
      if (disc < 0) continue;
      const hit = (-b - Math.sqrt(disc)) / (2 * a);
      if (hit > 0 && hit < bestT) { bestT = hit; best = t.universal; }
    }
    return best;
  }

  /** Draw a frame if anything changed. `moving` stays true while a camera move is running. */
  frame(now: number): { drew: boolean; moving: boolean } {
    let moving = false;
    if (this.tweenLength > 0) {
      if (this.tweenStart < 0) this.tweenStart = now;
      const raw = clamp((now - this.tweenStart) / this.tweenLength, 0, 1);
      const t = ease(raw);
      this.pose = {
        yaw: angleLerp(this.from.yaw, this.to.yaw, t),
        pitch: lerp(this.from.pitch, this.to.pitch, t),
        dist: lerp(this.from.dist, this.to.dist, t),
        target: lerp3(this.from.target, this.to.target, t),
      };
      this.focus = lerp(this.focusFrom, this.focusTo, t);
      if (raw >= 1) {
        this.tweenLength = 0;
        if (!this.focusTo) this.focused = null;
      } else moving = true;
      this.dirty = true;
    }
    if (!this.dirty) return { drew: false, moving };
    this.dirty = false;
    this.draw();
    return { drew: true, moving };
  }

  private draw() {
    const gl = this.gl;
    const u = this.uniforms;
    const { eye, view, viewProj } = this.camera();
    const bg = this.colors.background;
    gl.viewport(0, 0, this.width, this.height);
    gl.clearColor(bg[0], bg[1], bg[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // The paper grid first, behind everything.
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.depthMask(false);
    gl.useProgram(this.paper.program);
    gl.uniform3fv(this.paper.uniforms.uPaper, bg);
    gl.uniform3fv(this.paper.uniforms.uLine, this.colors.grid);
    gl.uniform2f(this.paper.uniforms.uCentre, this.width / 2, this.height / 2);
    gl.uniform1f(this.paper.uniforms.uCell, this.width / 30);
    gl.uniform1f(this.paper.uniforms.uStroke, Math.max(1, this.width / 520));
    gl.bindBuffer(gl.ARRAY_BUFFER, this.paper.vbo);
    gl.enableVertexAttribArray(this.paper.corner);
    gl.vertexAttribPointer(this.paper.corner, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(true);

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.enable(gl.BLEND);
    // Keep the canvas itself opaque while faded teeth blend over it.
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.program);

    // Lights travel with the camera so the model is lit from wherever it is seen.
    const right: Vec3 = [view[0], view[4], view[8]];
    const up: Vec3 = [view[1], view[5], view[9]];
    const back: Vec3 = [view[2], view[6], view[10]];
    const light = (x: number, y: number, z: number) => normalize(add(add(scale(right, x), scale(up, y)), scale(back, z)));
    gl.uniformMatrix4fv(u.uViewProj, false, viewProj);
    gl.uniform3fv(u.uEye, eye);
    gl.uniform3fv(u.uKey, light(-0.45, 0.75, 0.6));
    gl.uniform3fv(u.uRoot, this.colors.root);
    gl.uniform3fv(u.uPaper, bg);
    gl.uniform3fv(u.uInk, this.colors.ink);
    // Millimetres one pixel covers at the camera's target, for devices without derivatives.
    gl.uniform1f(u.uPixel, (2 * this.pose.dist * Math.tan(FOV / 2)) / this.height);

    const fade = lerp(1, 0.1, this.focus);
    const faint: { depth: number; run: () => void }[] = [];
    const forward = scale(back, -1);
    const depthOf = (p: Vec3) => dot(sub(p, eye), forward);

    this.jaw.teeth.forEach((tooth, i) => {
      const look = this.looks[i];
      if (!look) return;
      const isFocus = this.focused === tooth.universal;
      const alpha = isFocus ? 1 : fade;
      const ghost = look.ghost ? 1 : isFocus ? 0 : this.focus;
      const ring = this.selected === tooth.universal ? (isFocus ? 1 - this.focus : 1) : 0;
      const run = () => {
        gl.frontFace(tooth.mirrored ? gl.CW : gl.CCW);
        gl.uniformMatrix4fv(u.uModel, false, tooth.model);
        gl.uniform3fv(u.uBase, look.base);
        gl.uniform1f(u.uGloss, look.gloss);
        gl.uniform1f(u.uAlpha, look.ghost ? Math.min(alpha, isFocus ? 0.5 : 0.22) : alpha);
        gl.uniform1f(u.uGhost, ghost);
        gl.uniform1f(u.uJaw, 0);
        gl.uniform4f(u.uRim, this.colors.highlight[0], this.colors.highlight[1], this.colors.highlight[2], 0.8 * ring);
        look.surfaces.forEach((s, k) => gl.uniform4f(u[`uSurface${k}`], s ? s[0] : 0, s ? s[1] : 0, s ? s[2] : 0, s ? 1 : 0));
        this.drawMesh(this.toothMeshes.get(`${tooth.arch}${tooth.type}`)!);
      };
      // Every tooth is see-through, so they all go back to front; the one in focus goes last.
      faint.push({ depth: depthOf(tooth.crownCentre) - (isFocus ? 500 : 0), run });
    });

    this.jaw.gums.forEach((gum, i) => {
      const run = () => {
        gl.frontFace(gl.CCW);
        gl.uniformMatrix4fv(u.uModel, false, gum.model);
        gl.uniform3fv(u.uBase, this.colors.bone);
        gl.uniform1f(u.uGloss, 0.2);
        // The jaw is always see-through, as bone is on an X-ray.
        gl.uniform1f(u.uAlpha, lerp(0.75, 0.3, this.focus));
        gl.uniform1f(u.uGhost, 1);
        gl.uniform1f(u.uJaw, 1);
        gl.uniform4f(u.uRim, 0, 0, 0, 0);
        for (let k = 0; k < 5; k++) gl.uniform4f(u[`uSurface${k}`], 0, 0, 0, 0);
        this.drawMesh(this.gumMeshes[i]);
      };
      // Drawn after the teeth it holds, so the roots show through it.
      faint.push({ depth: depthOf(transformPoint(gum.model, [0, 0, -30])) - 1000, run });
    });

    gl.depthMask(true);
    faint.sort((a, b) => b.depth - a.depth).forEach((f) => f.run());
    gl.flush();
  }

  private drawMesh(mesh: GlMesh) {
    const gl = this.gl;
    const stride = VERTEX_SIZE * 4;
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
    gl.enableVertexAttribArray(this.attrs.pos);
    gl.vertexAttribPointer(this.attrs.pos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(this.attrs.normal);
    gl.vertexAttribPointer(this.attrs.normal, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(this.attrs.aux);
    gl.vertexAttribPointer(this.attrs.aux, 2, gl.FLOAT, false, stride, 24);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  }
}
