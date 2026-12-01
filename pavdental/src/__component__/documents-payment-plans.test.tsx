import { act, fireEvent, screen } from "@testing-library/react-native";
import { Alert, Linking } from "react-native";
import { renderScreen } from "./test-utils";
import DocumentVaultScreen from "@/app/(patient)/records/vault";
import PaymentPlansScreen from "@/app/(patient)/records/financing";
import { documentUrl, freshDocumentUrl, linkExpired } from "@/features/records/document-link";

jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn() }), router: { back: jest.fn() } }));
jest.mock("@/lib/pull-to-refresh", () => ({ usePullToRefresh: () => ({ refreshing: false, onRefresh: jest.fn() }) }));
jest.mock("@/features/auth/auth-store", () => ({ useCurrentUser: () => ({ id: "u1" }) }));
const mockDocs = jest.fn();
const mockFinance = jest.fn();
jest.mock("@/features/hooks/use-dental-api", () => ({
  useDocumentVault: () => mockDocs(),
  useFinancing: () => mockFinance(),
}));

const future = "2099-01-01T00:00:00Z";
const doc = (id: string, over: Record<string, unknown> = {}) => ({
  id, title: `Doc ${id}`, docType: "xray", fileSizeBytes: 2048, createdAt: "2026-11-20T10:30:00Z",
  downloadUrl: `https://example.test/${id}`, expiresAt: future, ...over,
});
const result = (over: Record<string, unknown>) => ({
  data: undefined, isLoading: false, isError: false, refetch: jest.fn(), fetchNextPage: jest.fn(), hasNextPage: false, isFetchingNextPage: false, ...over,
});

let open: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  mockFinance.mockReturnValue({ data: undefined });
});

describe("document links", () => {
  it("only treats web addresses as usable links", () => {
    expect(documentUrl({ id: "a", downloadUrl: "https://x.test/a" })).toBe("https://x.test/a");
    expect(documentUrl({ id: "a", downloadUrl: "" })).toBeNull();
    expect(documentUrl({ id: "a", downloadUrl: "javascript:alert(1)" })).toBeNull();
  });

  it("refreshes an expired signed link before opening", async () => {
    const now = Date.parse("2026-12-01T10:00:00Z");
    const stale = { id: "a", downloadUrl: "https://x.test/old", expiresAt: "2026-12-01T09:59:00Z" };
    expect(linkExpired(stale, now)).toBe(true);
    const refetch = jest.fn(async () => [{ id: "a", downloadUrl: "https://x.test/new", expiresAt: "2026-12-01T10:15:00Z" }]);
    await expect(freshDocumentUrl(stale, refetch, now)).resolves.toBe("https://x.test/new");
    const fresh = { id: "a", downloadUrl: "https://x.test/now", expiresAt: "2026-12-01T10:10:00Z" };
    await expect(freshDocumentUrl(fresh, refetch, now)).resolves.toBe("https://x.test/now");
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});

describe("Documents", () => {
  it("opens a document from its row", async () => {
    mockDocs.mockReturnValue(result({ data: [doc("a")] }));
    renderScreen(<DocumentVaultScreen />);
    expect(screen.getByText("20 Nov 2026 · 2 KB")).toBeOnTheScreen();
    await act(async () => { fireEvent.press(screen.getByRole("button", { name: "Download Doc a" })); });
    expect(open).toHaveBeenCalledWith("https://example.test/a");
  });

  it("refetches an expired link instead of opening a dead one", async () => {
    const refetch = jest.fn(async () => ({ data: [doc("a", { downloadUrl: "https://example.test/fresh" })] }));
    mockDocs.mockReturnValue(result({ data: [doc("a", { expiresAt: "2020-01-01T00:00:00Z" })], refetch }));
    renderScreen(<DocumentVaultScreen />);
    await act(async () => { fireEvent.press(screen.getByRole("button", { name: "Download Doc a" })); });
    expect(refetch).toHaveBeenCalled();
    expect(open).toHaveBeenCalledWith("https://example.test/fresh");
  });

  it("does not offer a download for a document without a link", () => {
    mockDocs.mockReturnValue(result({ data: [doc("a", { downloadUrl: "" })] }));
    renderScreen(<DocumentVaultScreen />);
    expect(screen.getByRole("button", { name: "Doc a, download not available" })).toBeDisabled();
    expect(screen.getByText(/Not available to download/)).toBeOnTheScreen();
  });

  it("explains when a link cannot be opened", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    open.mockRejectedValue(new Error("No browser"));
    mockDocs.mockReturnValue(result({ data: [doc("a")] }));
    renderScreen(<DocumentVaultScreen />);
    await act(async () => { fireEvent.press(screen.getByRole("button", { name: "Download Doc a" })); });
    expect(alert).toHaveBeenCalledWith("Couldn't open the document", "No browser");
  });

  it("keeps loaded documents when a refresh fails, and pages on demand", () => {
    const fetchNextPage = jest.fn();
    mockDocs.mockReturnValue(result({ data: [doc("a")], isError: true, hasNextPage: true, fetchNextPage }));
    renderScreen(<DocumentVaultScreen />);
    expect(screen.getByRole("alert")).toHaveTextContent(/Showing the last update/);
    expect(screen.getByText("Doc a")).toBeOnTheScreen();
    expect(screen.getByText("1+ document")).toBeOnTheScreen();
    fireEvent.press(screen.getByRole("button", { name: "Load more documents" }));
    expect(fetchNextPage).toHaveBeenCalled();
  });

  it("separates loading, empty and an initial error", () => {
    mockDocs.mockReturnValue(result({ isLoading: true }));
    const a = renderScreen(<DocumentVaultScreen />);
    expect(screen.getByLabelText("Loading documents")).toBeOnTheScreen();
    expect(screen.queryByText("No documents yet")).toBeNull();
    a.unmount();

    mockDocs.mockReturnValue(result({ data: [] }));
    const b = renderScreen(<DocumentVaultScreen />);
    expect(screen.getByText("No documents yet")).toBeOnTheScreen();
    b.unmount();

    const refetch = jest.fn();
    mockDocs.mockReturnValue(result({ isError: true, refetch }));
    renderScreen(<DocumentVaultScreen />);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not load your documents. Please try again.");
    expect(screen.queryByText("No documents yet")).toBeNull();
    fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(refetch).toHaveBeenCalled();
  });
});

describe("Payment plans", () => {
  it("opens the practice's finance page, or the fallback when the server gives none", () => {
    mockFinance.mockReturnValue({ data: { financeInfoUrl: "https://example.test/finance" } });
    const a = renderScreen(<PaymentPlansScreen />);
    fireEvent.press(screen.getByRole("link", { name: "Open finance page" }));
    expect(open).toHaveBeenLastCalledWith("https://example.test/finance");
    a.unmount();

    mockFinance.mockReturnValue({ data: undefined });
    renderScreen(<PaymentPlansScreen />);
    expect(screen.getByText(/Applying is done with the finance provider, not in this app/)).toBeOnTheScreen();
    fireEvent.press(screen.getByRole("link", { name: "Open finance page" }));
    expect(open).toHaveBeenLastCalledWith("https://www.pavdental.com/services/finance");
  });
});
