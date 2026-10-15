// Netopia Payments v2 - server-side client. Never import this from a client component.
// Shapes and rules follow the official SDK (github.com/netopiapayments/python-sdk):
//   - POST {base}/payment/card/start, header `Authorization: <apiKey>`
//   - body { config, payment, order }; without card data Netopia returns payment.paymentURL
//     (hosted card page) and the customer is redirected there
//   - IPN carries a `Verification-token` JWT (RS512) signed by Netopia:
//     iss = "NETOPIA Payments", aud = our POS signature, sub = base64(sha512(raw body))
import { createHash, createPublicKey, verify as verifySignature, type KeyObject } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";

const LIVE_BASE = "https://secure.mobilpay.ro/pay";
const SANDBOX_BASE = "https://secure.sandbox.netopia-payments.com";

export function netopiaConfig() {
  const isLive = process.env.NETOPIA_IS_LIVE === "true";
  return {
    isLive,
    baseUrl: isLive ? LIVE_BASE : SANDBOX_BASE,
    apiKey: process.env.NETOPIA_API_KEY ?? "",
    posSignature: process.env.NETOPIA_POS_SIGNATURE ?? "",
  };
}

export function isNetopiaConfigured(): boolean {
  const c = netopiaConfig();
  return Boolean(c.apiKey && c.posSignature && !c.apiKey.startsWith("your_"));
}

// ─── Payment status codes (PaymentStatus enum in the official SDK) ───────────
export const NTP_STATUS = {
  NEW: 1,
  OPENED: 2,
  PAID: 3,
  CANCELED: 4,
  CONFIRMED: 5,
  PENDING: 6,
  SCHEDULED: 7,
  CREDIT: 8,
  CHARGEBACK_INIT: 9,
  CHARGEBACK_ACCEPT: 10,
  ERROR: 11,
  DECLINED: 12,
  FRAUD: 13,
  PENDING_AUTH: 14,
  AUTH_3D: 15,
  CHARGEBACK_REPRESENTMENT: 16,
  REVERSED: 17,
  EXPIRED: 23,
} as const;

export type PaymentOutcome = "paid" | "pending" | "failed" | "refunded";

export function outcomeFor(status: number | null | undefined): PaymentOutcome {
  switch (status) {
    case NTP_STATUS.PAID:
    case NTP_STATUS.CONFIRMED:
      return "paid";
    case NTP_STATUS.CREDIT:
    case NTP_STATUS.REVERSED:
      return "refunded";
    case NTP_STATUS.CANCELED:
    case NTP_STATUS.ERROR:
    case NTP_STATUS.DECLINED:
    case NTP_STATUS.EXPIRED:
    case NTP_STATUS.CHARGEBACK_ACCEPT:
      return "failed";
    default:
      return "pending";
  }
}

// ─── Request / response types ────────────────────────────────────────────────
export interface NetopiaAddress {
  email: string;
  phone: string;
  firstName: string;
  lastName: string;
  city: string;
  country: number; // ISO 3166 numeric, 642 = Romania
  countryName: string;
  state: string;
  postalCode: string;
  details: string;
}

export interface NetopiaProduct {
  name: string;
  code: string;
  category: string;
  price: number;
  vat: number;
}

export interface NetopiaStartRequest {
  config: {
    emailTemplate: string;
    emailSubject: string;
    cancelUrl: string;
    notifyUrl: string;
    redirectUrl: string;
    language: "ro" | "en";
  };
  payment: {
    options: { installments: number; bonus: number };
    instrument: null;
    data: Record<string, string>;
  };
  order: {
    ntpID: string | null;
    posSignature: string;
    dateTime: string;
    orderID: string;
    description: string;
    amount: number;
    currency: "RON";
    billing: NetopiaAddress;
    shipping: NetopiaAddress;
    products: NetopiaProduct[];
    installments: { selected: number; available: number[] };
    data: Record<string, string>;
  };
}

export interface NetopiaPaymentData {
  ntpID?: string;
  status?: number;
  amount?: number;
  currency?: string;
  paymentURL?: string;
}

export interface NetopiaResponse {
  code?: string;
  message?: string;
  error?: { code?: string; message?: string } | null;
  payment?: NetopiaPaymentData | null;
  customerAction?: Record<string, unknown> | null;
  order?: Record<string, unknown> | null;
}

async function post(endpoint: string, body: unknown): Promise<NetopiaResponse> {
  const { baseUrl, apiKey } = netopiaConfig();
  if (!apiKey) throw new Error("NETOPIA_API_KEY lipsește din configurare.");

  const res = await fetch(`${baseUrl}${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: apiKey },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(30_000),
  });

  const text = await res.text();
  let json: NetopiaResponse;
  try {
    json = JSON.parse(text) as NetopiaResponse;
  } catch {
    throw new Error(`Netopia a răspuns cu ${res.status}: ${text.slice(0, 300)}`);
  }
  if (!res.ok && !json.payment) {
    throw new Error(`Netopia ${res.status}: ${json.error?.message ?? json.message ?? text.slice(0, 300)}`);
  }
  return json;
}

export function startPayment(body: NetopiaStartRequest): Promise<NetopiaResponse> {
  return post("/payment/card/start", body);
}

export function getPaymentStatus(ntpID: string, orderID: string): Promise<NetopiaResponse> {
  const { posSignature } = netopiaConfig();
  return post("/operation/status", { posID: posSignature, ntpID, orderID });
}

export function generateOrderId(): string {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase().slice(0, 5);
  return `SEB-${stamp}-${rand}`;
}

// ─── IPN verification ────────────────────────────────────────────────────────
let cachedKey: KeyObject | null = null;

function loadPublicKey(): KeyObject {
  if (cachedKey) return cachedKey;
  // Prefer the env var (works on Netlify); fall back to the certificate file for local dev.
  let pem = process.env.NETOPIA_PUBLIC_KEY?.replace(/\\n/g, "\n").trim();
  if (!pem) {
    const sig = process.env.NETOPIA_POS_SIGNATURE ?? "";
    const file = process.env.NETOPIA_PUBLIC_KEY_PATH || `certs/live.${sig}.public.cer`;
    pem = readFileSync(path.resolve(process.cwd(), file), "utf8");
  }
  cachedKey = createPublicKey(pem);
  return cachedKey;
}

function b64urlToBuffer(s: string): Buffer {
  return Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");
}

export type IpnVerification =
  | { ok: true; payload: { payment?: NetopiaPaymentData; order?: { orderID?: string; ntpID?: string } } }
  | { ok: false; reason: string };

export function verifyIpn(token: string | null, rawBody: string): IpnVerification {
  if (!token) return { ok: false, reason: "Lipsește header-ul Verification-token" };
  const parts = token.split(".");
  if (parts.length !== 3) return { ok: false, reason: "Token malformat" };

  let header: { alg?: string };
  let claims: { iss?: string; aud?: string | string[]; sub?: string; exp?: number; nbf?: number };
  try {
    header = JSON.parse(b64urlToBuffer(parts[0]).toString("utf8"));
    claims = JSON.parse(b64urlToBuffer(parts[1]).toString("utf8"));
  } catch {
    return { ok: false, reason: "Token ilizibil" };
  }

  const algs: Record<string, string> = { RS512: "sha512", RS384: "sha384", RS256: "sha256" };
  const hash = algs[header.alg ?? "RS512"];
  if (!hash) return { ok: false, reason: `Algoritm nepermis: ${header.alg}` };

  let validSig = false;
  try {
    validSig = verifySignature(
      hash,
      Buffer.from(`${parts[0]}.${parts[1]}`),
      loadPublicKey(),
      b64urlToBuffer(parts[2]),
    );
  } catch (err) {
    return { ok: false, reason: `Cheia publică Netopia nu poate fi încărcată: ${(err as Error).message}` };
  }
  if (!validSig) return { ok: false, reason: "Semnătură invalidă" };

  const now = Math.floor(Date.now() / 1000);
  if (claims.exp && now > claims.exp + 60) return { ok: false, reason: "Token expirat" };
  if (claims.nbf && now < claims.nbf - 60) return { ok: false, reason: "Token încă nevalid" };
  if (claims.iss !== "NETOPIA Payments") return { ok: false, reason: "Emitent invalid" };

  const aud = Array.isArray(claims.aud) ? claims.aud[0] : claims.aud;
  if (!aud || aud !== netopiaConfig().posSignature) return { ok: false, reason: "Audiență invalidă" };

  const bodyHash = createHash("sha512").update(rawBody, "utf8").digest("base64");
  if (bodyHash !== claims.sub) return { ok: false, reason: "Conținutul notificării a fost modificat" };

  try {
    return { ok: true, payload: JSON.parse(rawBody) };
  } catch {
    return { ok: false, reason: "Conținut JSON invalid" };
  }
}
