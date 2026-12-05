import { fireEvent, render, screen } from "@testing-library/react-native";
import { ArtCallout } from "@/components";
import { PNG_ILLUSTRATION_NAMES } from "@/components/illustrations";

describe("ArtCallout", () => {
  it("leads with painted art, and only the link is a button when there is one", () => {
    const onPress = jest.fn();
    render(<ArtCallout art="emergency" title="Dental emergency?" body="Call 999 for an emergency." actionLabel="Check your symptoms" onPress={onPress} />);
    expect(screen.getByText("Dental emergency?")).toBeOnTheScreen();
    expect(screen.getAllByRole("button")).toHaveLength(1);
    fireEvent.press(screen.getByRole("button", { name: "Check your symptoms" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("is one button named by its title when it has no link", () => {
    const onPress = jest.fn();
    render(<ArtCallout art="documents" title="No chart yet" body="Body" onPress={onPress} />);
    fireEvent.press(screen.getByRole("button", { name: "No chart yet" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("can be dismissed", () => {
    const onDismiss = jest.fn();
    render(<ArtCallout art="documents" title="Tip" body="Body" onDismiss={onDismiss} />);
    fireEvent.press(screen.getByRole("button", { name: "Dismiss" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("every callout piece has painted art", () => {
    expect(PNG_ILLUSTRATION_NAMES).toEqual(expect.arrayContaining(["emergency", "documents"]));
  });
});
