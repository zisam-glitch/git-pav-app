import { fireEvent, screen } from "@testing-library/react-native";
import { renderScreen } from "./test-utils";
import OdontogramScreen from "@/app/(patient)/records/odontogram";
import { buildChart } from "@/features/records/tooth-chart";
import { MAX_OPEN, buildJaw, openJaw } from "@/features/records/tooth-3d/jaw-layout";
import { JawRenderer, SURFACES } from "@/features/records/tooth-3d/jaw-renderer";
import { MODEL_COLORS, toothLooks } from "@/features/records/tooth-3d/tooth-looks";
import { TOOTH_SPECS, VERTEX_SIZE, buildToothMesh } from "@/features/records/tooth-3d/tooth-mesh";
import { hexToRgb } from "@/features/records/tooth-3d/mat";
import { toothModelColors } from "@/theme";

let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => mockParams,
  router: { back: jest.fn() },
}));
jest.mock("@/lib/pull-to-refresh", () => ({ usePullToRefresh: () => ({ refreshing: false, onRefresh: jest.fn() }) }));
jest.mock("@/features/auth/auth-store", () => ({ useCurrentUser: () => ({ id: "example-patient" }) }));
const mockChart = jest.fn();
jest.mock("@/features/hooks/use-dental-api", () => ({ useOdontogram: () => mockChart() }));

const sound = { mesial: "healthy", distal: "healthy", occlusal: "healthy", buccal: "healthy", lingual: "healthy" };
const tooth = (n: number, surfaces: Record<string, string> = {}) => ({ toothNumber: n, quadrant: "upper_right", surfaces: { ...sound, ...surfaces } });

/** A WebGL context that accepts every call, so the renderer's maths can run without a device. */
function fakeGl(): WebGLRenderingContext {
  return new Proxy({}, {
    get: (_t, name) => (typeof name === "string" && /^[A-Z_0-9]+$/.test(name) ? 1 : () => ({})),
  }) as unknown as WebGLRenderingContext;
}

// The hint is decoration for sighted users, so it is hidden from screen readers.
const HINT = "Drag to turn · Tap a tooth";
beforeEach(() => { mockParams = {}; });

describe("3D tooth shapes", () => {
  it("builds a closed, outward-facing mesh for every tooth type that fits its measurements", () => {
    for (const arch of ["upper", "lower"] as const) {
      for (let type = 1; type <= 8; type++) {
        const spec = TOOTH_SPECS[arch][type - 1];
        const { vertices, indices } = buildToothMesh(arch, type);
        expect(indices.length % 3).toBe(0);
        expect(Math.max(...indices)).toBeLessThan(vertices.length / VERTEX_SIZE);
        let top = -Infinity, bottom = Infinity, wide = 0;
        for (let i = 0; i < vertices.length; i += VERTEX_SIZE) {
          expect(Number.isFinite(vertices[i] + vertices[i + 1] + vertices[i + 2])).toBe(true);
          expect(Math.hypot(vertices[i + 3], vertices[i + 4], vertices[i + 5])).toBeCloseTo(1, 3);
          top = Math.max(top, vertices[i + 2]);
          bottom = Math.min(bottom, vertices[i + 2]);
          wide = Math.max(wide, Math.abs(vertices[i]));
        }
        // The crown stands about its height above the gum line and the roots reach their length below it.
        expect(top).toBeGreaterThan(spec.h * 0.9);
        expect(top).toBeLessThan(spec.h * 1.3);
        expect(bottom).toBeCloseTo(-spec.root, 0);
        expect(wide).toBeLessThan(spec.w * 0.62);
      }
    }
  });
});

describe("3D mouth layout", () => {
  const jaw = buildJaw();

  it("places all 32 teeth by their stored number, facing the patient", () => {
    expect(jaw.teeth.map((t) => t.universal)).toEqual(Array.from({ length: 32 }, (_, i) => i + 1));
    // Tooth 1 is the upper right third molar: the patient's right is on the left (-x) and upper is +y.
    expect(jaw.teeth[0]).toMatchObject({ arch: "upper", type: 8 });
    expect(jaw.teeth[0].crownCentre[0]).toBeLessThan(0);
    expect(jaw.teeth[15].crownCentre[0]).toBeGreaterThan(0);
    expect(jaw.teeth[7]).toMatchObject({ arch: "upper", type: 1 });
    expect(jaw.teeth[23]).toMatchObject({ arch: "lower", type: 1 });
    expect(jaw.teeth[23].crownCentre[0]).toBeGreaterThan(0); // lower left central incisor
    expect(jaw.teeth[31]).toMatchObject({ arch: "lower", type: 8 });
    expect(jaw.teeth[31].crownCentre[0]).toBeLessThan(0);
    // Every upper tooth sits above the lower tooth it bites on (1 on 32, 2 on 31, and so on).
    for (let n = 1; n <= 16; n++) expect(jaw.teeth[n - 1].crownCentre[1]).toBeGreaterThan(jaw.teeth[32 - n].crownCentre[1]);
    // Front teeth sit nearest the viewer.
    expect(jaw.teeth[7].crownCentre[2]).toBeGreaterThan(jaw.teeth[0].crownCentre[2]);
  });

  it("keeps neighbouring teeth apart", () => {
    for (let i = 0; i < 31; i++) {
      if (i === 15) continue; // 16 and 17 are in different arches
      const a = jaw.teeth[i], b = jaw.teeth[i + 1];
      const gap = Math.hypot(a.crownCentre[0] - b.crownCentre[0], a.crownCentre[1] - b.crownCentre[1], a.crownCentre[2] - b.crownCentre[2]);
      expect(gap).toBeGreaterThan(Math.min(a.spec.w, b.spec.w) * 0.8);
    }
  });
});

describe("3D mouth opening", () => {
  it("swings the lower jaw and its teeth about the hinge, and leaves the upper jaw alone", () => {
    const jaw = buildJaw(0);
    const closed = jaw.teeth.map((t) => [...t.crownCentre]);
    openJaw(jaw, 30);
    expect(jaw.open).toBe(30);
    for (let n = 1; n <= 16; n++) expect(jaw.teeth[n - 1].crownCentre).toEqual(closed[n - 1]);
    // The front teeth are furthest from the hinge, so they drop the most.
    const drop = (n: number) => closed[n - 1][1] - jaw.teeth[n - 1].crownCentre[1];
    expect(drop(24)).toBeGreaterThan(25);
    expect(drop(24)).toBeGreaterThan(drop(17));
    expect(drop(17)).toBeGreaterThan(5);
    // The mouth cannot open past its limit or close past shut.
    openJaw(jaw, 90);
    expect(jaw.open).toBe(MAX_OPEN);
    openJaw(jaw, -5);
    expect(jaw.open).toBe(0);
    for (let n = 17; n <= 32; n++) for (let k = 0; k < 3; k++) expect(jaw.teeth[n - 1].crownCentre[k]).toBeCloseTo(closed[n - 1][k], 4);
  });
});

describe("3D model motion", () => {
  it("turns into its view when it first appears, unless motion is off", () => {
    const renderer = new JawRenderer(fakeGl(), 800, 700, MODEL_COLORS);
    renderer.frame(0);
    renderer.enter();
    expect(renderer.frame(16).moving).toBe(true);
    expect(renderer.frame(5000).moving).toBe(false);
    renderer.still = true;
    renderer.enter();
    expect(renderer.frame(5016).moving).toBe(false);
  });

  it("eases between views and teeth, glides after a drag and holds still when asked to", () => {
    const renderer = new JawRenderer(fakeGl(), 800, 700, MODEL_COLORS);
    expect(renderer.frame(0).moving).toBe(false);
    renderer.setView("side");
    expect(renderer.frame(16).moving).toBe(true);
    expect(renderer.frame(16 + 400).moving).toBe(true);
    expect(renderer.frame(16 + 700).moving).toBe(false);
    // A released drag keeps turning, slowing to a stop.
    renderer.rotateBy(12, 0);
    renderer.release();
    expect(renderer.frame(800).moving).toBe(true);
    let t = 800;
    while (renderer.frame(t += 16).moving && t < 5000);
    expect(t).toBeLessThan(2500);
    // The jaw opens over a few frames.
    renderer.setOpen(30);
    expect(renderer.frame(t += 16).moving).toBe(true);
    expect(renderer.jaw.open).toBeLessThan(30);
    renderer.frame(t += 1000);
    expect(renderer.jaw.open).toBe(30);
    // The camera flies to a tooth and then rests: nothing turns by itself.
    renderer.focusOn(30);
    expect(renderer.frame(t += 16).moving).toBe(true);
    renderer.frame(t += 1000);
    expect(renderer.frame(t += 16).moving).toBe(false);
    // Going on to the next tooth is another move of the same kind.
    renderer.focusOn(29);
    expect(renderer.frame(t += 16).moving).toBe(true);
    renderer.frame(t += 1000);
    expect(renderer.isFocused).toBe(true);
    // A slow renderer still makes its camera moves, but a released drag does not go on turning.
    renderer.slow = true;
    renderer.setView("front");
    expect(renderer.frame(t += 16).moving).toBe(true);
    renderer.frame(t += 1000);
    renderer.rotateBy(12, 0);
    renderer.release();
    expect(renderer.frame(t += 16).moving).toBe(false);
    renderer.slow = false;
    // Still: nothing moves by itself, and every change lands at once.
    renderer.still = true;
    renderer.setView("upper");
    renderer.pulse();
    renderer.setOpen(0);
    expect(renderer.frame(t += 16)).toEqual({ drew: true, moving: false });
    expect(renderer.jaw.open).toBe(0);
  });
});

describe("3D model picking", () => {
  it("finds the tooth the camera has flown to, and nothing in an empty corner", () => {
    const renderer = new JawRenderer(fakeGl(), 800, 700, MODEL_COLORS);
    expect(renderer.pick(0.01, 0.01)).toBeNull();
    for (const n of [3, 8, 14, 19, 24, 30]) {
      renderer.focusOn(n, false);
      // The camera looks straight at the crown.
      expect(renderer.pick(0.5, 0.5)).toBe(n);
    }
    renderer.focusOn(null, false);
    expect(renderer.isFocused).toBe(false);
  });
});

describe("3D model of one tooth alone", () => {
  it("draws only that tooth, with no bone, and brings the mouth back afterwards", () => {
    let meshes = 0;
    const gl = new Proxy({}, {
      get: (_t, name) => (typeof name !== "string" ? undefined : /^[A-Z_0-9]+$/.test(name) ? 1 : name === "drawElements" ? () => { meshes += 1; } : () => ({})),
    }) as unknown as WebGLRenderingContext;
    const renderer = new JawRenderer(gl, 800, 500, MODEL_COLORS);
    renderer.setLooks(toothLooks(buildChart([tooth(2), tooth(30, { occlusal: "crown" })])));
    renderer.frame(16);
    const whole = meshes;
    expect(whole).toBeGreaterThan(32);

    meshes = 0;
    renderer.setSolo(30);
    // The camera is already there: nothing is left to move.
    expect(renderer.frame(32)).toEqual({ drew: true, moving: false });
    expect(meshes).toBe(1);

    meshes = 0;
    renderer.setSolo(null);
    renderer.frame(48);
    expect(meshes).toBe(whole);
  });
});

describe("3D model colours", () => {
  it("only restates the record: unrecorded is grey, missing is a ghost, findings tint their own surface", () => {
    const looks = toothLooks(buildChart([tooth(2), tooth(3, { occlusal: "decay", mesial: "filled" }), { number: 9, condition: "missing" }, { number: 30, condition: "crown" }]));
    expect(looks).toHaveLength(32);
    expect(looks[0]).toMatchObject({ base: hexToRgb(toothModelColors.unrecorded), ghost: false });
    expect(looks[1].base).toEqual(hexToRgb(toothModelColors.enamel));
    expect(looks[1].surfaces.every((s) => s === null)).toBe(true);
    expect(looks[2].surfaces[SURFACES.indexOf("occlusal")]).toEqual(hexToRgb(toothModelColors.decay));
    expect(looks[2].surfaces[SURFACES.indexOf("mesial")]).toEqual(hexToRgb(toothModelColors.treated));
    expect(looks[2].surfaces[SURFACES.indexOf("buccal")]).toBeNull();
    expect(looks[8].ghost).toBe(true);
    expect(looks[29].surfaces.every((s) => s !== null)).toBe(true);
  });
});

describe("Tooth chart screen with the 3D model", () => {
  it("zooms in on a chosen tooth and back out to all teeth", () => {
    mockChart.mockReturnValue({ data: [tooth(2), tooth(30, { occlusal: "crown" })], isLoading: false, isError: false, refetch: jest.fn() });
    renderScreen(<OdontogramScreen />);
    expect(screen.getByLabelText(/^3D model of your teeth/)).toBeOnTheScreen();
    expect(screen.getByText(HINT, { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Show all teeth" })).toBeNull();
    // The model's licence (CC BY 4.0) asks for its makers to be credited where it is shown.
    expect(screen.getByText(/University of Dundee School of Dentistry.*BodyParts3D.*CC BY 4\.0/)).toBeOnTheScreen();

    fireEvent.press(screen.getByRole("button", { name: "Tooth 46, Lower right first molar: Crown" }));
    expect(screen.queryByText(HINT, { includeHiddenElements: true })).toBeNull();
    fireEvent.press(screen.getByRole("button", { name: "Show all teeth" }));
    expect(screen.getByText(HINT, { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it("shows the chosen tooth alone in its details", () => {
    mockChart.mockReturnValue({ data: [tooth(2), tooth(30, { occlusal: "crown" })], isLoading: false, isError: false, refetch: jest.fn() });
    renderScreen(<OdontogramScreen />);
    expect(screen.queryByLabelText(/^3D model of Tooth/)).toBeNull();
    fireEvent.press(screen.getByRole("button", { name: "Tooth 46, Lower right first molar: Crown" }));
    fireEvent.press(screen.getByRole("button", { name: "Open details for Tooth 46" }));
    expect(screen.getByLabelText("3D model of Tooth 46, Lower right first molar. Drag to turn it.")).toBeOnTheScreen();
  });

  it("offers the views, the mouth and the jaw bone as buttons", () => {
    mockChart.mockReturnValue({ data: [tooth(2), tooth(30, { occlusal: "crown" })], isLoading: false, isError: false, refetch: jest.fn() });
    renderScreen(<OdontogramScreen />);
    // One button steps through the views in order and comes back round.
    for (const [from, to] of [["Front", "Inside"], ["Inside", "Upper"], ["Upper", "Lower"], ["Lower", "Side"], ["Side", "Front"]]) {
      fireEvent.press(screen.getByRole("button", { name: `View: ${from}` }));
      expect(screen.getByRole("button", { name: `View: ${to}` })).toBeOnTheScreen();
    }

    // Changing the view leaves a zoomed-in tooth.
    fireEvent.press(screen.getByRole("button", { name: "Tooth 46, Lower right first molar: Crown" }));
    expect(screen.getByRole("button", { name: "Show all teeth" })).toBeOnTheScreen();
    fireEvent.press(screen.getByRole("button", { name: "View: Front" }));
    expect(screen.queryByRole("button", { name: "Show all teeth" })).toBeNull();

    // The mouth opens in steps of 5 degrees, from shut to 30.
    expect(screen.getByLabelText("Mouth open 15 degrees")).toHaveTextContent("15°");
    for (let i = 0; i < 3; i++) fireEvent.press(screen.getByRole("button", { name: "Open the mouth wider" }));
    expect(screen.getByLabelText("Mouth open 30 degrees")).toHaveTextContent("30°");
    expect(screen.getByRole("button", { name: "Open the mouth wider" })).toBeDisabled();
    for (let i = 0; i < 6; i++) fireEvent.press(screen.getByRole("button", { name: "Close the mouth" }));
    expect(screen.getByLabelText("Mouth open 0 degrees")).toHaveTextContent("0°");
    expect(screen.getByRole("button", { name: "Close the mouth" })).toBeDisabled();

    fireEvent.press(screen.getByRole("button", { name: "Jaw bone: See-through" }));
    fireEvent.press(screen.getByRole("button", { name: "Jaw bone: Solid" }));
    fireEvent.press(screen.getByRole("button", { name: "Jaw bone: Hidden" }));
    expect(screen.getByRole("button", { name: "Jaw bone: See-through" })).toBeOnTheScreen();
  });

  it("puts the controls away while the text is scrolled and brings them back at the top", () => {
    mockChart.mockReturnValue({ data: [tooth(2), tooth(30, { occlusal: "crown" })], isLoading: false, isError: false, refetch: jest.fn() });
    renderScreen(<OdontogramScreen />);
    const scrollTo = (y: number) => fireEvent.scroll(screen.getByTestId("tooth-chart-text"), { nativeEvent: { contentOffset: { y } } });
    expect(screen.getByRole("button", { name: "Open the mouth wider" })).toBeOnTheScreen();
    scrollTo(120);
    expect(screen.queryByRole("button", { name: "Open the mouth wider" })).toBeNull();
    expect(screen.queryByRole("button", { name: "View: Front" })).toBeNull();
    // Going back and choosing a tooth stay within reach.
    expect(screen.getByRole("button", { name: "Go back" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Tooth 46, Lower right first molar: Crown" })).toBeOnTheScreen();
    scrollTo(0);
    expect(screen.getByRole("button", { name: "Open the mouth wider" })).toBeOnTheScreen();
  });

  it("leaves the model out until there is a chart to show", () => {
    mockChart.mockReturnValue({ data: [], isLoading: false, isError: false, refetch: jest.fn() });
    renderScreen(<OdontogramScreen />);
    expect(screen.queryByLabelText(/^3D model of your teeth/)).toBeNull();
  });
});
