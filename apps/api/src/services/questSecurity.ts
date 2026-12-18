import { createHash, createHmac, timingSafeEqual } from "node:crypto"

export const GUEST_CLAIM_TTL_MS = 30 * 60_000
export const GUEST_ATTEMPT_VIEW_TTL_MS = 24 * 60 * 60_000

const GUEST_CLAIM_FUTURE_SKEW_MS = 60_000
const TELEGRAM_INIT_DATA_MAX_AGE_SEC = 300
const TURNSTILE_TIMEOUT_MS = 4_000
const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"

function deriveGuestClaimKey(secret: string): Buffer {
  return createHmac("sha256", secret).update("phark:quest-claim:v1").digest()
}

function deriveGuestAttemptViewKey(secret: string): Buffer {
  return createHmac("sha256", secret).update("quest-view-v1").digest()
}

export function createGuestAttemptViewToken(
  payload: { attemptId: string; scenarioId: string; issuedAtMs?: number },
  secret: string
): string {
  const issuedAtMs = payload.issuedAtMs ?? Date.now()
  const encodedBody = Buffer.from(
    JSON.stringify({
      a: payload.attemptId,
      s: payload.scenarioId,
      i: issuedAtMs
    }),
    "utf8"
  ).toString("base64url")
  const signature = createHmac("sha256", deriveGuestAttemptViewKey(secret))
    .update(encodedBody)
    .digest("base64url")
  return `${encodedBody}.${signature}`
}

export function verifyGuestAttemptViewToken(
  token: string,
  secret: string,
  nowMs: number = Date.now()
):
  | { ok: true; attemptId: string; scenarioId: string; issuedAtMs: number }
  | { ok: false; reason: "malformed" | "invalid_sig" | "expired" } {
  if (typeof token !== "string") {
    return { ok: false, reason: "malformed" }
  }
  const parts = token.split(".")
  if (parts.length !== 2) {
    return { ok: false, reason: "malformed" }
  }
  const [encodedBody, encodedSig] = parts
  if (!encodedBody || !encodedSig) {
    return { ok: false, reason: "malformed" }
  }

  const expectedSig = createHmac("sha256", deriveGuestAttemptViewKey(secret))
    .update(encodedBody)
    .digest()
  const providedSig = Buffer.from(encodedSig, "base64url")
  if (providedSig.length !== expectedSig.length || !timingSafeEqual(providedSig, expectedSig)) {
    return { ok: false, reason: "invalid_sig" }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(Buffer.from(encodedBody, "base64url").toString("utf8"))
  } catch {
    return { ok: false, reason: "malformed" }
  }

  if (parsed === null || typeof parsed !== "object") {
    return { ok: false, reason: "malformed" }
  }
  const record = parsed as Record<string, unknown>
  if (
    typeof record.a !== "string" ||
    record.a.length === 0 ||
    typeof record.s !== "string" ||
    record.s.length === 0 ||
    typeof record.i !== "number" ||
    !Number.isFinite(record.i)
  ) {
    return { ok: false, reason: "malformed" }
  }

  if (
    nowMs - record.i > GUEST_ATTEMPT_VIEW_TTL_MS ||
    record.i > nowMs + GUEST_CLAIM_FUTURE_SKEW_MS
  ) {
    return { ok: false, reason: "expired" }
  }

  return {
    ok: true,
    attemptId: record.a,
    scenarioId: record.s,
    issuedAtMs: record.i
  }
}

export function signGuestClaimToken(
  payload: { attemptId: string; scenarioId: string; issuedAtMs: number },
  secret: string
): string {
  const encodedBody = Buffer.from(
    JSON.stringify({
      a: payload.attemptId,
      s: payload.scenarioId,
      i: payload.issuedAtMs
    }),
    "utf8"
  ).toString("base64url")
  const signature = createHmac("sha256", deriveGuestClaimKey(secret))
    .update(encodedBody)
    .digest("base64url")
  return `${encodedBody}.${signature}`
}

export function verifyGuestClaimToken(
  token: string,
  secret: string,
  nowMs: number = Date.now()
):
  | { ok: true; attemptId: string; scenarioId: string; issuedAtMs: number }
  | { ok: false; reason: "malformed" | "invalid_sig" | "expired" } {
  if (typeof token !== "string") {
    return { ok: false, reason: "malformed" }
  }
  const parts = token.split(".")
  if (parts.length !== 2) {
    return { ok: false, reason: "malformed" }
  }
  const [encodedBody, encodedSig] = parts
  if (!encodedBody || !encodedSig) {
    return { ok: false, reason: "malformed" }
  }

  const expectedSig = createHmac("sha256", deriveGuestClaimKey(secret))
    .update(encodedBody)
    .digest()
  const providedSig = Buffer.from(encodedSig, "base64url")
  if (providedSig.length !== expectedSig.length || !timingSafeEqual(providedSig, expectedSig)) {
    return { ok: false, reason: "invalid_sig" }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(Buffer.from(encodedBody, "base64url").toString("utf8"))
  } catch {
    return { ok: false, reason: "malformed" }
  }

  if (parsed === null || typeof parsed !== "object") {
    return { ok: false, reason: "malformed" }
  }
  const record = parsed as Record<string, unknown>
  if (
    typeof record.a !== "string" ||
    record.a.length === 0 ||
    typeof record.s !== "string" ||
    record.s.length === 0 ||
    typeof record.i !== "number" ||
    !Number.isFinite(record.i)
  ) {
    return { ok: false, reason: "malformed" }
  }

  if (
    nowMs - record.i > GUEST_CLAIM_TTL_MS ||
    record.i > nowMs + GUEST_CLAIM_FUTURE_SKEW_MS
  ) {
    return { ok: false, reason: "expired" }
  }

  return {
    ok: true,
    attemptId: record.a,
    scenarioId: record.s,
    issuedAtMs: record.i
  }
}

export function hashTokenSha256(raw: string): string {
  return createHash("sha256").update(raw).digest("hex")
}

export function hashClientIp(ip: string, secret: string): string {
  return createHmac("sha256", secret)
    .update("phark:quest-ip:v1:" + ip.trim())
    .digest("hex")
}

export function verifyTelegramInitData(
  initDataRaw: string,
  botToken: string,
  nowSec: number = Math.floor(Date.now() / 1000)
):
  | { ok: true; telegramUserId: string; username: string | null }
  | { ok: false; reason: string } {
  if (!initDataRaw || !initDataRaw.trim() || !botToken) {
    return { ok: false, reason: "missing_init_data" }
  }

  const params = new URLSearchParams(initDataRaw)
  const hash = params.get("hash")
  if (!hash || !/^[0-9a-fA-F]{64}$/.test(hash)) {
    return { ok: false, reason: "missing_or_invalid_hash" }
  }

  const entries: Array<[string, string]> = []
  for (const [key, value] of params.entries()) {
    if (key === "hash") continue
    entries.push([key, value])
  }
  entries.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
  const dataCheckString = entries.map(([key, value]) => `${key}=${value}`).join("\n")

  const secretKey = createHmac("sha256", "WebAppData").update(botToken).digest()
  const expectedBuf = createHmac("sha256", secretKey).update(dataCheckString).digest()
  const providedBuf = Buffer.from(hash, "hex")
  if (providedBuf.length !== expectedBuf.length || !timingSafeEqual(providedBuf, expectedBuf)) {
    return { ok: false, reason: "invalid_signature" }
  }

  const authDateRaw = params.get("auth_date")
  if (!authDateRaw || !/^\d+$/.test(authDateRaw)) {
    return { ok: false, reason: "invalid_auth_date" }
  }
  const authDate = Number.parseInt(authDateRaw, 10)
  if (!Number.isFinite(authDate) || Math.abs(nowSec - authDate) > TELEGRAM_INIT_DATA_MAX_AGE_SEC) {
    return { ok: false, reason: "expired_auth_date" }
  }

  const userRaw = params.get("user")
  if (!userRaw) {
    return { ok: false, reason: "missing_user" }
  }

  let parsedUser: unknown
  try {
    parsedUser = JSON.parse(userRaw)
  } catch {
    return { ok: false, reason: "invalid_user" }
  }

  if (parsedUser === null || typeof parsedUser !== "object") {
    return { ok: false, reason: "invalid_user" }
  }
  const userObj = parsedUser as { id?: unknown; username?: unknown }
  if (typeof userObj.id !== "number" && typeof userObj.id !== "string") {
    return { ok: false, reason: "invalid_user" }
  }
  const telegramUserId = String(userObj.id)
  if (telegramUserId.length === 0) {
    return { ok: false, reason: "invalid_user" }
  }
  const username = typeof userObj.username === "string" ? userObj.username : null

  return {
    ok: true,
    telegramUserId,
    username
  }
}

export function sanitizeEmbedAllowedOrigins(
  origins: readonly string[] | null | undefined
): string[] | null {
  if (origins == null) {
    return null
  }
  const sanitized = new Set<string>()
  for (const entry of origins) {
    if (typeof entry !== "string") continue
    const raw = entry.trim()
    if (raw.length === 0) continue
    if (/[\s;'"*?#]/.test(raw)) continue
    let url: URL
    try {
      url = new URL(raw)
    } catch {
      continue
    }
    if (url.protocol !== "https:") continue
    if (url.username !== "" || url.password !== "") continue
    if (url.pathname !== "/" && url.pathname !== "") continue
    if (url.search !== "" || url.hash !== "") continue
    sanitized.add(url.origin)
  }
  return Array.from(sanitized)
}

export function buildEmbedFrameAncestorsCsp(
  embedEnabled: boolean,
  visibility: string,
  origins: readonly string[] | null | undefined
): { allowed: boolean; csp: string } {
  if (!embedEnabled || visibility !== "public") {
    return { allowed: false, csp: "frame-ancestors 'none'" }
  }
  if (origins == null) {
    return { allowed: true, csp: "frame-ancestors https:" }
  }
  const sanitized = sanitizeEmbedAllowedOrigins(origins)
  if (!sanitized || sanitized.length === 0) {
    return { allowed: true, csp: "frame-ancestors 'self'" }
  }
  return {
    allowed: true,
    csp: `frame-ancestors 'self' ${sanitized.join(" ")}`
  }
}

export async function verifyTurnstileIfConfigured(
  token: string | null | undefined,
  ip: string,
  secret: string | null
): Promise<boolean> {
  if (!secret) {
    return true
  }
  const trimmedToken = token?.trim()
  if (!trimmedToken) {
    return false
  }
  try {
    const body = new URLSearchParams({
      secret,
      response: trimmedToken,
      remoteip: ip
    })
    const res = await fetch(TURNSTILE_VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      signal: AbortSignal.timeout(TURNSTILE_TIMEOUT_MS)
    })
    if (!res.ok) {
      return false
    }
    const json = (await res.json()) as { success?: unknown }
    return Boolean(json?.success)
  } catch {
    return false
  }
}
