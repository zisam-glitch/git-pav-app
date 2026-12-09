import { act, fireEvent, screen } from "@testing-library/react-native";
import { renderScreen } from "./test-utils";
import MessagesScreen from "@/app/(patient)/(tabs)/messages";
import MessageThreadScreen from "@/app/(patient)/message-thread";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => ({ id: "t1" }),
  router: { back: jest.fn() },
}));
jest.mock("@/lib/pull-to-refresh", () => ({ usePullToRefresh: () => ({ refreshing: false, onRefresh: jest.fn() }) }));
jest.mock("@/components/emergency-triage-modal", () => ({ EmergencyTriageModal: () => null }));
jest.mock("expo-image", () => ({ Image: () => null }));
const mockPick = jest.fn();
const mockUpload = jest.fn();
jest.mock("@/features/video/pick-photo", () => ({ pickTriagePhoto: () => mockPick() }));
jest.mock("@/features/records/records-api", () => ({ uploadMessagePhoto: (...a: unknown[]) => mockUpload(...a) }));

const mockThreads = jest.fn();
const mockCreate = jest.fn();
const mockThread = jest.fn();
const mockReply = jest.fn();
jest.mock("@/features/hooks/use-dental-api", () => ({
  useMessageThreads: () => mockThreads(),
  usePracticeHours: () => ({ hoursText: "Mon-Fri 09:00-17:30" }),
  useCreateMessageThreadMutation: () => ({ mutateAsync: (...a: unknown[]) => mockCreate(...a), isPending: false }),
  useMessageThread: () => mockThread(),
  useReplyMessageThreadMutation: () => ({ mutateAsync: (...a: unknown[]) => mockReply(...a), isPending: false }),
  useMarkMessageThreadReadMutation: () => ({ mutate: jest.fn() }),
}));

const thread = (id: string, over: Record<string, unknown> = {}) => ({
  id, subject: `Subject ${id}`, from: "Dr Example", preview: `Preview ${id}`, sentAtIso: "2026-11-10T10:00:00Z", isRead: true, hasAttachment: false, ...over,
});
const list = (over: Record<string, unknown>) => ({ data: undefined, isLoading: false, isError: false, refetch: jest.fn(), ...over });
const page = { id: "t1", subject: "My tooth", isRead: true, hasMore: false, nextBefore: null, messages: [
  { id: "m1", senderRole: "clinician", senderName: "Dr Example", body: "How is it today?", sentAtIso: "2026-11-10T10:05:00Z" },
] };

beforeEach(() => {
  jest.clearAllMocks();
  mockThread.mockReturnValue({ data: { pages: [page] }, isLoading: false, isError: false, error: null, refetch: jest.fn(), hasNextPage: false, fetchNextPage: jest.fn(), isFetchingNextPage: false });
});

describe("Messages inbox", () => {
  it("keeps loaded conversations when a refresh fails", () => {
    mockThreads.mockReturnValue(list({ data: [thread("a")], isError: true }));
    renderScreen(<MessagesScreen />);
    expect(screen.getByRole("alert")).toHaveTextContent(/Showing the last update/);
    expect(screen.getByText("Subject a")).toBeOnTheScreen();
  });

  it("marks unread conversations for screen readers", () => {
    mockThreads.mockReturnValue(list({ data: [thread("a", { isRead: false })] }));
    renderScreen(<MessagesScreen />);
    expect(screen.getByLabelText("Message from Dr Example: Subject a").props.accessibilityHint).toBe("Unread");
  });

  it("sends a new message to the chosen recipient", async () => {
    mockThreads.mockReturnValue(list({ data: [] }));
    mockCreate.mockResolvedValue({});
    renderScreen(<MessagesScreen />);
    fireEvent.press(screen.getByRole("button", { name: "New message" }));
    fireEvent.press(screen.getByRole("radio", { name: "Send to your dentist" }));
    fireEvent.changeText(screen.getByPlaceholderText("e.g. Question about appointment or care"), "Sensitivity");
    fireEvent.changeText(screen.getByPlaceholderText("Type your message here…"), "It hurts when cold.");
    await act(async () => { fireEvent.press(screen.getByRole("button", { name: "Send message" })); });
    expect(mockCreate).toHaveBeenCalledWith({ subject: "Sensitivity", body: "It hurts when cold.", recipientType: "care_team" });
    expect(screen.getByText("Message sent to your care team")).toBeOnTheScreen();
  });

  it("keeps the draft and says it did not send when sending fails", async () => {
    mockThreads.mockReturnValue(list({ data: [] }));
    mockCreate.mockRejectedValue(new Error("Network request failed"));
    renderScreen(<MessagesScreen />);
    fireEvent.press(screen.getByRole("button", { name: "New message" }));
    fireEvent.changeText(screen.getByPlaceholderText("e.g. Question about appointment or care"), "Sensitivity");
    fireEvent.changeText(screen.getByPlaceholderText("Type your message here…"), "It hurts when cold.");
    await act(async () => { fireEvent.press(screen.getByRole("button", { name: "Send message" })); });
    expect(screen.getByText("Network request failed")).toBeOnTheScreen();
    expect(screen.getByPlaceholderText("Type your message here…").props.value).toBe("It hurts when cold.");
  });
});

describe("Conversation reply bar", () => {
  it("only enables Send when there is something to send", async () => {
    mockReply.mockResolvedValue({});
    renderScreen(<MessageThreadScreen />);
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    fireEvent.changeText(screen.getByLabelText("Your reply"), "Better today");
    await act(async () => { fireEvent.press(screen.getByRole("button", { name: "Send" })); });
    expect(mockReply).toHaveBeenCalledWith({ threadId: "t1", body: "Better today", attachmentKeys: [] });
  });

  it("adds a photo and sends it with the reply", async () => {
    mockPick.mockResolvedValue({ uri: "file:///example.jpg" });
    mockUpload.mockResolvedValue("photo-key-1");
    mockReply.mockResolvedValue({});
    renderScreen(<MessageThreadScreen />);
    await act(async () => { fireEvent.press(screen.getByRole("button", { name: "Add a photo" })); });
    expect(mockUpload).toHaveBeenCalledWith("t1", { uri: "file:///example.jpg" });
    expect(screen.getByRole("button", { name: "Send" })).toBeEnabled();
    await act(async () => { fireEvent.press(screen.getByRole("button", { name: "Send" })); });
    expect(mockReply).toHaveBeenCalledWith({ threadId: "t1", body: "", attachmentKeys: ["photo-key-1"] });
  });
});
