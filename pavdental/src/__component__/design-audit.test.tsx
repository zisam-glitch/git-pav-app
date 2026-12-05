import { screen } from "@testing-library/react-native";
import { renderScreen } from "./test-utils";
import HelpScreen from "@/app/(patient)/help";
import NotificationsScreen from "@/app/(patient)/notifications";
import PerksScreen from "@/app/(patient)/perks";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
  router: { back: jest.fn() },
}));
jest.mock("@/features/notifications/notification-hooks", () => ({
  useNotificationHistoryPages: () => ({
    data: [{ id: "a", type: "push", title: "Reminder", body: "Body", data: {}, sentAt: "2026-11-10T10:00:00Z" }],
    isLoading: false, isError: false, refetch: jest.fn(), hasNextPage: false, isFetchingNextPage: false, fetchNextPage: jest.fn(),
  }),
}));
jest.mock("@/features/hooks/use-dental-api", () => ({
  usePracticeHours: () => ({ hoursText: "Mon-Fri 09:00-17:30" }),
  useRewards: () => ({
    data: {
      pointsBalance: 120,
      vouchers: [{ id: "v1", voucherCode: "V-EX-0001", rewardTitle: "Voucher", discountPence: 500 }],
      catalog: [{ id: "r1", title: "£5 off a deposit", category: "Voucher", pointsCost: 100, discountPence: 500, description: "Synthetic." }],
    },
    isLoading: false, isError: false,
  }),
  useRedeemRewardMutation: () => ({ mutateAsync: jest.fn(), isPending: false }),
}));

const headers = () => screen.getAllByRole("header").map((h) => h.props.children);

describe("Screens brought into line by the design audit", () => {
  it("Help has a page title and keeps every way to reach the practice", () => {
    renderScreen(<HelpScreen />);
    expect(headers()).toContain("Help and contact");
    expect(screen.getAllByRole("button").length).toBeGreaterThanOrEqual(5); // back + four contacts
    expect(screen.getByText("Medical emergency? Call 999")).toBeTruthy();
  });

  it("Notifications has a page title above the list", () => {
    renderScreen(<NotificationsScreen />);
    expect(headers()).toContain("Notifications");
    expect(screen.getByText("Reminder")).toBeTruthy();
  });

  it("Rewards has a page title, headed sections and the voucher code", () => {
    renderScreen(<PerksScreen />);
    expect(headers()).toEqual(expect.arrayContaining(["Rewards"]));
    expect(screen.getByText("Code V-EX-0001")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Redeem voucher" })).toBeTruthy();
  });
});
