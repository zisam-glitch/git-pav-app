import { bottomSpace } from "@/components/bottom-space";

describe("space under bottom-edge footers", () => {
  it("lets the iPhone home-indicator strip double as the footer padding", () => {
    expect(bottomSpace(34, 16, "ios")).toBe(34);
    expect(bottomSpace(0, 16, "ios")).toBe(16);
  });

  it("keeps the gap above the Android navigation bar instead of inside it", () => {
    expect(bottomSpace(48, 16, "android")).toBe(64); // three-button bar
    expect(bottomSpace(24, 16, "android")).toBe(40); // gesture pill
    expect(bottomSpace(0, 16, "android")).toBe(16); // no bar inset
  });
});
