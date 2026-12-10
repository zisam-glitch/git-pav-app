/**
 * Phone sign-in codes over WhatsApp, through a self-hosted OpenWA gateway
 * (https://github.com/rmyndharis/OpenWA).
 *
 *   POST {OPENWA_URL}/api/sessions/{sessionId}/messages/send-text
 *   X-API-Key: <key>      { chatId: "447700900123@c.us", text }
 *
 * The API still makes, stores and checks the code itself (otp-service); this
 * only carries the message. When OPENWA_URL, OPENWA_API_KEY and
 * OPENWA_SESSION_ID are all set it is used in place of Twilio. Errors log the
 * HTTP status only, never the number or the message (CS-1).
 */
import { maskPhone } from "./log-safety";
import { env as appEnv } from "../config/env";

const TIMEOUT_MS = 8000;

export interface OpenWaConfig {
  baseUrl: string;
  apiKey: string;
  sessionId: string;
}

/** The three settings, or null when codes should not go through OpenWA. */
export function openWaConfigFromEnv(env?: NodeJS.ProcessEnv): OpenWaConfig | null {
  const baseUrl = (env ? env.OPENWA_URL : appEnv.openWaUrl)?.trim().replace(/\/+$/, "");
  const apiKey = (env ? env.OPENWA_API_KEY : appEnv.openWaApiKey)?.trim();
  const sessionId = (env ? env.OPENWA_SESSION_ID : appEnv.openWaSessionId)?.trim();
  if (!baseUrl || !apiKey || !sessionId) return null;
  if (/^(mock|stub)|replace_?with|replace_me/i.test(apiKey) || /replace_?with|replace_me/i.test(baseUrl)) return null;
  try {
    const url = new URL(baseUrl);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  } catch {
    return null;
  }
  return { baseUrl, apiKey, sessionId };
}

/** "+44 7700 900123" -> "447700900123@c.us". Null when it isn't a plausible number. */
export function toWhatsAppChatId(phone: string): string | null {
  const digits = phone.replace(/[^\d]/g, "");
  if (digits.length < 7 || digits.length > 15) return null;
  return `${digits}@c.us`;
}

/** Sends a WhatsApp text. True when OpenWA accepted it. Never throws. */
export async function sendWhatsAppText(
  config: OpenWaConfig,
  phone: string,
  text: string,
  fetchImpl: typeof fetch = fetch
): Promise<boolean> {
  const chatId = toWhatsAppChatId(phone);
  if (!chatId) return false;
  try {
    const res = await fetchImpl(
      `${config.baseUrl}/api/sessions/${encodeURIComponent(config.sessionId)}/messages/send-text`,
      {
        method: "POST",
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { "Content-Type": "application/json", "X-API-Key": config.apiKey },
        body: JSON.stringify({ chatId, text }),
      }
    );
    if (res.ok) return true;
    console.error("[OpenWA] Could not send:", { status: res.status, to: maskPhone(phone) });
    return false;
  } catch (err) {
    console.error("[OpenWA] Could not reach the gateway:", err instanceof Error ? err.name : "error");
    return false;
  }
}
