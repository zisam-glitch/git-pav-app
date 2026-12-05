import { DESIGN_HEIGHT, DESIGN_WIDTH, SCALE, scaleFactorFor, scaleStyle, scaleStyles, sz } from "@/theme/scale";

describe("screen-relative sizing", () => {
  it("is exactly 1 on the iPhone 17 Pro the app is designed on", () => {
    expect(scaleFactorFor(DESIGN_WIDTH, DESIGN_HEIGHT)).toBe(1);
    expect(scaleFactorFor(DESIGN_HEIGHT, DESIGN_WIDTH)).toBe(1); // landscape
  });

  it("shrinks for a smaller phone by the tighter of width and height", () => {
    // A 360 x 800 dp Android phone: 360/402 = 0.896, 800/874 = 0.915.
    expect(scaleFactorFor(360, 800)).toBeCloseTo(360 / 402, 5);
    // A wide but short screen is limited by its height.
    expect(scaleFactorFor(430, 700)).toBeCloseTo(700 / 874, 5);
  });

  it("keeps tablets and tiny screens within limits", () => {
    expect(scaleFactorFor(1024, 1366)).toBe(1.3);
    expect(scaleFactorFor(240, 400)).toBe(0.8);
    expect(scaleFactorFor(0, 0)).toBe(1);
  });

  it("stays at 1 in tests, so component sizes are the design sizes", () => {
    expect(SCALE).toBe(1);
    expect(sz(48)).toBe(48);
  });

  it("scales sizes but leaves hairlines, ratios, colours and percentages alone", () => {
    const style = scaleStyle(
      {
        width: 100, height: "50%", padding: 20, marginTop: -10, gap: 8, fontSize: 16, lineHeight: 24,
        borderRadius: 12, borderWidth: 1, flex: 1, opacity: 0.5, zIndex: 2, aspectRatio: 1.5,
        color: "#163300", shadowOffset: { width: 0, height: 4 },
      },
      0.5,
    );
    expect(style).toEqual({
      width: 50, height: "50%", padding: 10, marginTop: -5, gap: 4, fontSize: 8, lineHeight: 12,
      borderRadius: 6, borderWidth: 1, flex: 1, opacity: 0.5, zIndex: 2, aspectRatio: 1.5,
      color: "#163300", shadowOffset: { width: 0, height: 2 },
    });
  });

  it("scales every named style in a sheet", () => {
    const sheet = scaleStyles({ card: { padding: 16 }, title: { fontSize: 30 } }, 2);
    expect(sheet).toEqual({ card: { padding: 32 }, title: { fontSize: 60 } });
  });
});
