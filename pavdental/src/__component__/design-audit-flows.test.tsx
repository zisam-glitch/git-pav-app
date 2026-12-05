import type { ReactElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { screen } from "@testing-library/react-native";
import { renderScreen } from "./test-utils";
import VideoSummaryScreen from "@/app/(patient)/video/summary";
import VanCompleteScreen from "@/app/(patient)/van/complete";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
  useLocalSearchParams: () => ({}),
  router: { back: jest.fn(), replace: jest.fn(), push: jest.fn() },
}));

const withQueries = (ui: ReactElement) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })}>{ui}</QueryClientProvider>
);
const headers = () => screen.getAllByRole("header").map((h) => h.props.children);

// The video and van flows draw their own page title and section headings, the
// same way the rest of the patient app does, so a screen reader can move by heading.
describe("Video and van screens brought into line by the design audit", () => {
  it("the consultation summary has headed sections", () => {
    renderScreen(withQueries(<VideoSummaryScreen />));
    expect(headers().flat()).toEqual(expect.arrayContaining(["Clinical summary", "Need a follow-up visit?"]));
  });

  it("the van visit confirmation has headed sections", () => {
    renderScreen(withQueries(<VanCompleteScreen />));
    expect(headers().flat()).toEqual(expect.arrayContaining(["Your visit", "Post-care & records"]));
  });
});
