import {
  add, clamp, dot, fromBasis, lerp, lerp3, lookAt, multiply, normalize, perspective, scale, sub, transformDir, transformPoint,
  type Mat4, type Vec3,
} from "./mat";
import { MAX_OPEN, buildJaw, openJaw, type Jaw, type ToothPlacement } from "./jaw-layout";
import { CROWN_CENTRE, VERTEX_SIZE, buildToothMesh, type Arch, type MeshData } from "./tooth-mesh";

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
  /** The skull and the lower jaw. */
  bone: Vec3;
  root: Vec3;
  highlight: Vec3;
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
varying vec2 vAux;
void main() {
  vec4 world = uModel * vec4(aPos, 1.0);
  vWorld = world.xyz;
  // Placements only rotate and mirror, so the model matrix also turns normals.
  vNormal = mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz) * aNormal;
  vLocalNormal = aNormal;
  vAux = aAux;
  gl_Position = uViewProj * world;
}`;

// Lifelike shading: ivory enamel with a glossy coat, yellower roots, and bone
// that can be seen through. Colours are worked in screen (sRGB) values.
const FRAG = `
precision highp float;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vLocalNormal;
varying vec2 vAux;
uniform vec3 uEye;
uniform vec3 uKey;
uniform vec3 uFill;
uniform vec3 uBase;
uniform vec3 uRoot;
uniform vec4 uSurface[5];
uniform float uGloss;
uniform float uAlpha;
uniform float uGhost;
uniform float uJaw;
uniform vec4 uRim;

void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(uEye - vWorld);
  // Bone is a thin shell seen from both sides.
  if (dot(n, v) < 0.0) n = mix(n, -n, uJaw);
  vec3 ln = normalize(vLocalNormal);
  float crown = 1.0 - step(0.5, vAux.x);

  vec3 albedo = uBase;
  float top = smoothstep(0.45, 0.85, ln.z);
  float side = 1.0 - top;
  albedo = mix(albedo, uSurface[0].rgb, uSurface[0].a * top);
  albedo = mix(albedo, uSurface[1].rgb, uSurface[1].a * side * smoothstep(0.35, 0.8, -ln.x));
  albedo = mix(albedo, uSurface[2].rgb, uSurface[2].a * side * smoothstep(0.35, 0.8, ln.x));
  albedo = mix(albedo, uSurface[3].rgb, uSurface[3].a * side * smoothstep(0.35, 0.8, ln.y));
  albedo = mix(albedo, uSurface[4].rgb, uSurface[4].a * side * smoothstep(0.35, 0.8, -ln.y));
  // A matt tooth (not recorded, or missing) is one colour, root and all.
  vec3 rootColour = mix(uBase, uRoot, step(0.5, uGloss));
  albedo = mix(mix(rootColour, albedo, crown), uBase, uJaw);

  // Warm light from above and a dim bounce from below, a key light over the
  // viewer's shoulder and a cool one from behind.
  float ndv = max(dot(n, v), 0.0);
  float fres = pow(1.0 - ndv, 3.0);
  vec3 ambient = mix(vec3(0.46, 0.43, 0.4), vec3(0.82, 0.8, 0.76), n.y * 0.5 + 0.5);
  float key = max(dot(n, uKey), 0.0);
  float fill = max(dot(n, uFill), 0.0);
  vec3 colour = albedo * (ambient * 0.62 + key * 0.56) + albedo * vec3(0.81, 0.9, 1.0) * fill * 0.2;
  // Fissures and other hollows read darker.
  colour *= mix(0.62, 1.0, vAux.y);
  // Enamel is glossy: a tight glint over a softer sheen, and a brighter edge.
  vec3 h = normalize(uKey + v);
  float ndh = max(dot(n, h), 0.0);
  float shine = mix(0.25, 1.0, crown) * uGloss * (1.0 - uJaw);
  colour += shine * (0.5 * pow(ndh, 90.0) + 0.14 * pow(ndh, 18.0));
  // The model stands on a light screen, so a solid shape darkens towards its outline to hold its edge.
  colour *= 1.0 - 0.3 * fres * (1.0 - uGhost);
  // The chosen tooth glows.
  colour = mix(colour, uRim.rgb, uRim.a * 0.5) + uRim.rgb * uRim.a * 0.22;

  float faint = 0.14 + 0.6 * fres;
  float alpha = uAlpha * mix(1.0, faint, uGhost);
  gl_FragColor = vec4(colour, clamp(alpha, 0.0, 1.0));
}`;

const FOV = (28 * Math.PI) / 180;

/** The camera's standing views of the mouth. */
export const VIEWS = ["front", "open", "upper", "lower", "side"] as const;
export type ViewName = (typeof VIEWS)[number];
/** How the jaw bones are drawn: see-through, solid, or not at all. */
export type BoneMode = "ghost" | "solid" | "off";

const VIEW_POSES: Record<ViewName, Pose> = {
  // The whole skull, face on.
  front: { yaw: 0, pitch: 0.02, dist: 560, target: [0, 56, -40] },
  // From a little below, into the open mouth.
  open: { yaw: 0, pitch: -0.23, dist: 207, target: [0, -2, -18] },
  // The biting surfaces of one arch, seen from the other.
  upper: { yaw: 0, pitch: -1.34, dist: 204, target: [0, 0, -20] },
  lower: { yaw: 0, pitch: 1.34, dist: 204, target: [0, 0, -20] },
  // The whole skull from the patient's right side.
  side: { yaw: -1.518, pitch: 0.03, dist: 560, target: [0, 56, -68] },
};
/** With the bone hidden the teeth stand alone, so the whole-skull views close in on them. */
const TEETH_POSES: Partial<Record<ViewName, Pose>> = {
  front: { yaw: 0, pitch: 0.02, dist: 230, target: [0, -4, -18] },
  side: { yaw: -1.518, pitch: 0.03, dist: 230, target: [0, -4, -26] },
};
/** A tooth is looked at from between these distances, from a little in front of straight-on and a little above or below. */
const TOOTH_NEAR = 70, TOOTH_FAR = 118, FRONT_LEAN = 0.22, TOOTH_PITCH = 0.2;
/** Camera moves, in milliseconds: between views, to a tooth, and the jaw opening. */
/** A tooth drawn alone: room round it, how far round from straight-on it is seen, and from how far above or below. */
const SOLO_MARGIN = 1.3, SOLO_TURN = 0.55, SOLO_PITCH = 0.42;
const VIEW_MS = 650, FOCUS_MS = 700, OPEN_MS = 320, ENTER_MS = 1100;
/** A picked tooth's ring pulses for this long. */
const PULSE_MS = 2400;
/** Share of its speed a released drag keeps each 60th of a second. */
const GLIDE = 0.91;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Where the camera is for a pose, and the pose for a camera at `eye` looking at `target`. */
function eyeOf(p: Pose): Vec3 {
  return add(p.target, scale([Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), Math.cos(p.yaw) * Math.cos(p.pitch)], p.dist));
}
function poseOf(eye: Vec3, target: Vec3): Pose {
  const d = sub(eye, target);
  const dist = Math.max(1, Math.hypot(d[0], d[1], d[2]));
  return { yaw: Math.atan2(d[0], d[2]), pitch: Math.asin(clamp(d[1] / dist, -1, 1)), dist, target };
}

export class JawRenderer {
  readonly jaw: Jaw = buildJaw();
  private gl: WebGLRenderingContext;
  private program: WebGLProgram;
  private attrs: { pos: number; normal: number; aux: number };
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private toothMeshes = new Map<string, GlMesh>();
  private boneMeshes: GlMesh[] = [];
  private view: ViewName = "front";
  private bone: BoneMode = "ghost";
  private openFrom = 0;
  private openTo = 0;
  private openStart = -1;
  private openLength = 0;
  /** Points a frame the last drag moved, kept turning after the finger lifts. */
  private glide: [number, number] = [0, 0];
  private gliding = false;
  private pulseFrom = -1;
  private pulsing = false;
  private now = 0;
  /** Set on a device too slow to animate, or when the user asks for less motion: nothing moves by itself. */
  still = false;
  /** Set when frames are slow: camera moves still run, with fewer frames, but nothing loops. */
  slow = false;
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
  private selected: number | null = null;
  /** When set, this one tooth is drawn alone, whole, with no mouth round it. */
  private solo: number | null = null;
  /** Where that tooth stands: upright in the middle, however it leans in the mouth. */
  private soloModel: Mat4 | null = null;
  private dirty = true;

  constructor(gl: WebGLRenderingContext, width: number, height: number, colors: RendererColors) {
    this.gl = gl;
    this.colors = colors;
    this.program = this.link(VERT, FRAG);
    this.attrs = {
      pos: gl.getAttribLocation(this.program, "aPos"),
      normal: gl.getAttribLocation(this.program, "aNormal"),
      aux: gl.getAttribLocation(this.program, "aAux"),
    };
    for (const name of ["uViewProj", "uModel", "uEye", "uKey", "uFill", "uBase", "uRoot", "uGloss", "uAlpha", "uGhost", "uRim", "uJaw"]) {
      this.uniforms[name] = gl.getUniformLocation(this.program, name);
    }
    for (let i = 0; i < 5; i++) this.uniforms[`uSurface${i}`] = gl.getUniformLocation(this.program, `uSurface[${i}]`);

    for (const arch of ["upper", "lower"] as const) {
      for (let type = 1; type <= 8; type++) this.toothMeshes.set(`${arch}${type}`, this.upload(buildToothMesh(arch, type)));
    }
    this.boneMeshes = this.jaw.bones.map((b) => this.upload(b.mesh));
    this.openTo = this.jaw.open;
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

  /** The whole mouth from the chosen view, drawn back to fit a narrow panel. */
  private overview(): Pose {
    const alone = this.solo ? this.jaw.teeth[this.solo - 1] : undefined;
    if (alone) return this.soloPose(alone);
    const v = (this.bone === "off" && TEETH_POSES[this.view]) || VIEW_POSES[this.view];
    const fit = 1 / clamp(this.width / this.height, 0.55, 1);
    return { yaw: v.yaw, pitch: v.pitch, dist: v.dist * fit, target: [v.target[0], v.target[1], v.target[2]] };
  }

  /**
   * Where the camera stands for one tooth: outside the arch and a little in front of it, level with the
   * biting edge, looking at the crown. It keeps the zoom it already has within a middle range, so going
   * from tooth to tooth is a glide along the arch and never a jump in or out.
   */
  private toothPose(t: ToothPlacement): Pose {
    const yaw = clamp(Math.atan2(t.outward[0], t.outward[2] + FRONT_LEAN), -1.75, 1.75);
    return {
      yaw,
      pitch: t.arch === "upper" ? -TOOTH_PITCH : TOOTH_PITCH,
      dist: clamp(this.pose.dist, TOOTH_NEAR, TOOTH_FAR),
      target: t.crownCentre,
    };
  }

  /**
   * Where the camera stands for a tooth drawn alone: three-quarters on to its outer face, a little towards
   * the biting edge, far enough off that the crown and the roots both fit.
   */
  private soloPose(t: ToothPlacement): Pose {
    const half = ((t.spec.h + t.spec.root) / 2) * SOLO_MARGIN;
    const fit = 1 / clamp(this.width / this.height, 0.55, 1);
    const up = t.arch === "upper" ? -1 : 1;
    return {
      yaw: SOLO_TURN,
      pitch: up * SOLO_PITCH,
      dist: (half / Math.tan(FOV / 2)) * fit,
      target: [0, (up * (t.spec.h - t.spec.root)) / 2, 0],
    };
  }

  /** Draw one tooth alone, or the whole mouth again with null. The camera goes straight to it. */
  setSolo(universal: number | null) {
    if (this.solo === universal) return;
    this.solo = universal;
    const t = universal ? this.jaw.teeth[universal - 1] : undefined;
    if (t) {
      // The tooth stands as it does in the mouth, upper crowns down and lower crowns up, with its outer face to the front.
      const up = t.arch === "upper" ? -1 : 1;
      const across = (t.mirrored ? 1 : -1) * up;
      this.soloModel = fromBasis([across, 0, 0], [0, 0, 1], [0, up, 0], [0, 0, 0]);
    } else this.soloModel = null;
    this.focusOn(null, false);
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

  /** Move the camera to one of the standing views of the whole mouth. */
  setView(view: ViewName, animate = true) {
    this.view = view;
    this.focusOn(null, animate, VIEW_MS);
  }

  /** Open or close the mouth, in degrees. */
  setOpen(degrees: number, animate = true) {
    const to = clamp(degrees, 0, MAX_OPEN);
    if (to === this.openTo) return;
    this.openFrom = this.jaw.open;
    this.openTo = to;
    this.openLength = animate && !this.still ? OPEN_MS : 0;
    this.openStart = -1;
    if (!this.openLength) openJaw(this.jaw, to);
    this.dirty = true;
  }

  setBone(mode: BoneMode) {
    if (this.bone === mode) return;
    const framed = this.overview();
    this.bone = mode;
    this.dirty = true;
    // Hiding or showing the bone changes what the whole-skull views have to fit.
    if (this.focusTo === 0 && this.overview().dist !== framed.dist) this.focusOn(null, true, VIEW_MS);
  }

  /** The model's entrance: it starts a little turned and further off, and settles into its view. */
  enter() {
    if (this.still || this.focusTo === 1) return;
    this.to = this.overview();
    this.from = { ...this.to, yaw: this.to.yaw + 0.6, pitch: this.to.pitch + 0.12, dist: this.to.dist * 1.14 };
    this.pose = { ...this.from };
    this.focusFrom = 0;
    this.focusTo = 0;
    this.tweenLength = ENTER_MS;
    this.tweenStart = -1;
    this.dirty = true;
  }

  /** Make the selected tooth's ring pulse for a moment, as when it has just been picked. */
  pulse() {
    if (this.still || this.slow) return;
    this.pulsing = true;
    this.pulseFrom = -1;
    this.dirty = true;
  }

  /** The finger has lifted from a drag: the model glides on and slows. */
  release() {
    this.gliding = !this.still && !this.slow && Math.hypot(this.glide[0], this.glide[1]) > 0.5;
    if (this.gliding) this.dirty = true;
  }

  /** Fly to one tooth, or back out to the whole mouth with null. */
  focusOn(universal: number | null, animate = true, length = FOCUS_MS) {
    this.gliding = false;
    const tooth = universal ? this.jaw.teeth[universal - 1] : undefined;
    this.from = { ...this.pose };
    this.to = tooth ? this.toothPose(tooth) : this.overview();
    this.focusFrom = this.focus;
    this.focusTo = tooth ? 1 : 0;
    this.tweenLength = animate && !this.still ? length : 0;
    this.tweenStart = -1;
    if (!this.tweenLength) {
      this.pose = { ...this.to };
      this.focus = this.focusTo;
    }
    this.dirty = true;
  }

  get isFocused(): boolean {
    return this.focusTo === 1;
  }

  /** Turn the model by a drag, in points. */
  rotateBy(dx: number, dy: number) {
    this.settle();
    this.gliding = false;
    this.glide = [dx, dy];
    this.turn(dx, dy);
  }

  private turn(dx: number, dy: number) {
    this.pose.yaw -= dx * 0.009;
    this.pose.pitch = clamp(this.pose.pitch + dy * 0.009, -1.35, 1.35);
    this.dirty = true;
  }

  /** Pinch: a factor above 1 moves closer. */
  zoomBy(factor: number) {
    this.settle();
    this.gliding = false;
    const base = this.focusTo ? this.to.dist : this.overview().dist;
    this.pose.dist = clamp(this.pose.dist / factor, base * 0.45, base * 1.5);
    this.dirty = true;
  }

  /** Jump to the end of everything that is moving. */
  finishMove() {
    if (this.tweenLength > 0) {
      this.pose = { ...this.to };
      this.settle();
    }
    if (this.openLength > 0) {
      this.openLength = 0;
      openJaw(this.jaw, this.openTo);
    }
    this.gliding = false;
    this.pulsing = false;
    this.dirty = true;
  }

  /** A gesture takes over from a running camera move. */
  private settle() {
    if (this.tweenLength === 0) return;
    this.tweenLength = 0;
    this.focus = this.focusTo;
  }

  private camera(): { eye: Vec3; view: Mat4; viewProj: Mat4 } {
    const { dist, target } = this.pose;
    const eye = eyeOf(this.pose);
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
    const dt = this.now ? Math.min(100, now - this.now) : 16;
    this.now = now;
    if (this.openLength > 0) {
      if (this.openStart < 0) this.openStart = now;
      const raw = clamp((now - this.openStart) / this.openLength, 0, 1);
      openJaw(this.jaw, lerp(this.openFrom, this.openTo, ease(raw)));
      if (raw >= 1) this.openLength = 0;
      else moving = true;
      this.dirty = true;
    }
    if (this.gliding) {
      const keep = Math.pow(GLIDE, dt / 16.7);
      this.glide = [this.glide[0] * keep, this.glide[1] * keep];
      this.turn(this.glide[0] * (dt / 16.7), this.glide[1] * (dt / 16.7));
      if (Math.hypot(this.glide[0], this.glide[1]) < 0.15) this.gliding = false;
      else moving = true;
    }
    if (this.pulsing) {
      if (this.pulseFrom < 0) this.pulseFrom = now;
      if (now - this.pulseFrom > PULSE_MS) this.pulsing = false;
      else moving = true;
      this.dirty = true;
    }
    if (this.tweenLength > 0) {
      if (this.tweenStart < 0) this.tweenStart = now;
      const raw = clamp((now - this.tweenStart) / this.tweenLength, 0, 1);
      const t = ease(raw);
      // The eye and the point it looks at each travel in a straight line, so the camera glides instead of swinging round.
      this.pose = raw >= 1 ? { ...this.to } : poseOf(lerp3(eyeOf(this.from), eyeOf(this.to), t), lerp3(this.from.target, this.to.target, t));
      this.focus = lerp(this.focusFrom, this.focusTo, t);
      if (raw >= 1) this.tweenLength = 0;
      else moving = true;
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
    gl.viewport(0, 0, this.width, this.height);
    // Nothing behind the model: the screen shows through.
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.enable(gl.BLEND);
    // Colour comes out multiplied by its alpha, which is what a see-through canvas wants.
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.program);

    // Lights travel with the camera so the model is lit from wherever it is seen.
    const right: Vec3 = [view[0], view[4], view[8]];
    const up: Vec3 = [view[1], view[5], view[9]];
    const back: Vec3 = [view[2], view[6], view[10]];
    const light = (x: number, y: number, z: number) => normalize(add(add(scale(right, x), scale(up, y)), scale(back, z)));
    gl.uniformMatrix4fv(u.uViewProj, false, viewProj);
    gl.uniform3fv(u.uEye, eye);
    gl.uniform3fv(u.uKey, light(0.32, 0.5, 0.8));
    gl.uniform3fv(u.uFill, light(-0.55, -0.2, -0.75));
    gl.uniform3fv(u.uRoot, this.colors.root);

    const solo = this.solo;
    const hidden: Arch | null = solo ? null : this.view === "upper" ? "lower" : this.view === "lower" ? "upper" : null;
    // A just-picked tooth's ring breathes, then holds.
    const glow = this.pulsing ? 0.6 + 0.4 * Math.sin((this.now - this.pulseFrom) / 130) : 0.8;
    const faint: { depth: number; run: () => void }[] = [];
    const forward = scale(back, -1);
    const depthOf = (p: Vec3) => dot(sub(p, eye), forward);

    this.jaw.teeth.forEach((tooth, i) => {
      const look = this.looks[i];
      if (!look || (solo && solo !== tooth.universal)) return;
      // The mouth stays whole round a tooth in focus: the camera comes to the tooth, and its ring marks it.
      const ghost = look.ghost ? 1 : 0;
      // A tooth alone needs no ring to mark it.
      const ring = !solo && this.selected === tooth.universal ? 1 : 0;
      // Looking at one arch's biting surfaces, the other arch would be in the way.
      const away = hidden === tooth.arch;
      const run = () => {
        // An outline must not hide what is behind it.
        gl.depthMask(!away && !look.ghost);
        gl.frontFace(tooth.mirrored ? gl.CW : gl.CCW);
        gl.uniformMatrix4fv(u.uModel, false, (solo && this.soloModel) || tooth.model);
        gl.uniform3fv(u.uBase, look.base);
        gl.uniform1f(u.uGloss, look.gloss);
        // A missing tooth is an outline, strong enough to read on a white screen.
        gl.uniform1f(u.uAlpha, look.ghost ? 0.85 : away ? 0.12 : 1);
        gl.uniform1f(u.uGhost, away ? 1 : ghost);
        gl.uniform1f(u.uJaw, 0);
        gl.uniform4f(u.uRim, this.colors.highlight[0], this.colors.highlight[1], this.colors.highlight[2], glow * ring);
        look.surfaces.forEach((s, k) => gl.uniform4f(u[`uSurface${k}`], s ? s[0] : 0, s ? s[1] : 0, s ? s[2] : 0, s ? 1 : 0));
        this.drawMesh(this.toothMeshes.get(`${tooth.arch}${tooth.type}`)!);
      };
      // They go on back to front, so an outlined tooth sits over what is behind it.
      faint.push({ depth: depthOf(tooth.crownCentre), run });
    });

    const solid = this.bone === "solid";
    if (this.bone !== "off" && !solo) this.jaw.bones.forEach((bone, i) => {
      // Looking down on the lower teeth the skull would be in the way, and the lower jaw would be when looking up at the upper ones.
      if (hidden === bone.arch) return;
      const run = () => {
        // Bones are thin shells seen from both sides.
        gl.disable(gl.CULL_FACE);
        gl.uniformMatrix4fv(u.uModel, false, bone.model);
        gl.uniform3fv(u.uBase, this.colors.bone);
        gl.uniform1f(u.uGloss, 0.2);
        // See-through bone leaves the depth buffer alone, so its far side shows through its near side.
        gl.depthMask(solid);
        gl.uniform1f(u.uAlpha, 1);
        gl.uniform1f(u.uGhost, solid ? 0 : 1);
        gl.uniform1f(u.uJaw, 1);
        gl.uniform4f(u.uRim, 0, 0, 0, 0);
        for (let k = 0; k < 5; k++) gl.uniform4f(u[`uSurface${k}`], 0, 0, 0, 0);
        this.drawMesh(this.boneMeshes[i]);
        gl.depthMask(true);
        gl.enable(gl.CULL_FACE);
      };
      // See-through bone goes on after the teeth it holds, so the roots show through it; solid bone goes first and hides them.
      faint.push({ depth: solid ? 1e6 : -1000 - i, run });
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
