import { openWaConfigFromEnv, sendWhatsAppText, toWhatsAppChatId } from "../lib/openwa";
import { CommunicationService } from "../lib/communication-service";

const config = { baseUrl: "https://wa.example.test", apiKey: "key-test", sessionId: "sess-1" };

describe("OpenWA phone codes", () => {
  let errors: jest.SpyInstance;
  beforeEach(() => {
    errors = jest.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => errors.mockRestore());

  it("needs all three settings and ignores placeholders", () => {
    const base = { OPENWA_URL: "https://wa.example.test/", OPENWA_API_KEY: "k", OPENWA_SESSION_ID: "s" } as NodeJS.ProcessEnv;
    expect(openWaConfigFromEnv(base)).toEqual({ baseUrl: "https://wa.example.test", apiKey: "k", sessionId: "s" });
    expect(openWaConfigFromEnv({ ...base, OPENWA_SESSION_ID: "" })).toBeNull();
    expect(openWaConfigFromEnv({ ...base, OPENWA_API_KEY: "replace_with_key" })).toBeNull();
    expect(openWaConfigFromEnv({ ...base, OPENWA_URL: "ftp://x" })).toBeNull();
    expect(openWaConfigFromEnv({})).toBeNull();
  });

  it("turns a phone number into a WhatsApp chat id", () => {
    expect(toWhatsAppChatId("+44 7700 900123")).toBe("447700900123@c.us");
    expect(toWhatsAppChatId("123")).toBeNull();
  });

  it("posts the text with the API key", async () => {
    const calls: { url: string; headers: Record<string, string>; body: any }[] = [];
    const impl = (async (url: unknown, init?: RequestInit) => {
      calls.push({ url: String(url), headers: init?.headers as Record<string, string>, body: JSON.parse(String(init?.body)) });
      return new Response("{}", { status: 201 });
    }) as unknown as typeof fetch;
    expect(await sendWhatsAppText(config, "+447700900123", "Code 123456", impl)).toBe(true);
    expect(calls[0].url).toBe("https://wa.example.test/api/sessions/sess-1/messages/send-text");
    expect(calls[0].headers["X-API-Key"]).toBe("key-test");
    expect(calls[0].body).toEqual({ chatId: "447700900123@c.us", text: "Code 123456" });
  });

  it("fails quietly, without the number or code in the log", async () => {
    const down = (async () => new Response("{}", { status: 500 })) as unknown as typeof fetch;
    expect(await sendWhatsAppText(config, "+447700900123", "Code 123456", down)).toBe(false);
    const thrown = (async () => {
      throw new Error("boom +447700900123");
    }) as unknown as typeof fetch;
    expect(await sendWhatsAppText(config, "+447700900123", "Code 123456", thrown)).toBe(false);
    const logged = JSON.stringify(errors.mock.calls);
    expect(logged).not.toContain("447700900123");
    expect(logged).not.toContain("123456");
  });
});

describe("phone codes: WhatsApp first, SMS as the fallback", () => {
  const saved = { ...process.env };
  const fetchSpy = jest.spyOn(global, "fetch");
  let errors: jest.SpyInstance;
  let infos: jest.SpyInstance;

  beforeEach(() => {
    fetchSpy.mockReset();
    errors = jest.spyOn(console, "error").mockImplementation(() => undefined);
    infos = jest.spyOn(console, "log").mockImplementation(() => undefined);
    process.env = { ...saved };
    process.env.OPENWA_URL = "https://wa.example.test";
    process.env.OPENWA_API_KEY = "key-test";
    process.env.OPENWA_SESSION_ID = "sess-1";
    delete process.env.TWILIO_ACCOUNT_SID;
    delete process.env.TWILIO_AUTH_TOKEN;
    delete process.env.TWILIO_FROM_PHONE;
  });
  afterEach(() => {
    errors.mockRestore();
    infos.mockRestore();
  });
  afterAll(() => {
    process.env = saved;
    fetchSpy.mockRestore();
  });

  const urls = () => fetchSpy.mock.calls.map(([url]) => String(url));
  const withTwilio = () => {
    process.env.TWILIO_ACCOUNT_SID = "AC0123456789abcdef";
    process.env.TWILIO_AUTH_TOKEN = "token-test";
    process.env.TWILIO_FROM_PHONE = "+447700900999";
  };

  it("sends by WhatsApp and does not also send an SMS", async () => {
    withTwilio();
    fetchSpy.mockResolvedValue(new Response("{}", { status: 201 }));
    const sent = await new CommunicationService().sendSms({ to: "+447700900123", body: "Code 123456" });
    expect(sent.success).toBe(true);
    expect(urls()).toEqual(["https://wa.example.test/api/sessions/sess-1/messages/send-text"]);
  });

  it("falls back to SMS when WhatsApp fails and Twilio has a sending number", async () => {
    withTwilio();
    fetchSpy
      .mockResolvedValueOnce(new Response("{}", { status: 500 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ sid: "SM1" }), { status: 201 }));
    const sent = await new CommunicationService().sendSms({ to: "+447700900123", body: "Code 123456" });
    expect(sent).toEqual({ success: true, sid: "SM1" });
    expect(urls()[1]).toContain("api.twilio.com");
  });

  it("fails, rather than pretending, when WhatsApp fails and there is no SMS", async () => {
    fetchSpy.mockResolvedValue(new Response("{}", { status: 500 }));
    const sent = await new CommunicationService().sendSms({ to: "+447700900123", body: "Code 123456" });
    expect(sent.success).toBe(false);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });
});
