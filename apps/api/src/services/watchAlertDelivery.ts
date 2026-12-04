import type {
  WatchAlertChannel,
  WatchAlertDeliveryError,
  WatchAlertDeliveryResult,
  WatchAlertDeliveryStatus,
  WatchAlertSeverity
} from "@phark/shared"

const DEFAULT_DELIVERY_TIMEOUT_MS = 8_000
const ALLOWED_DISCORD_WEBHOOK_HOSTS = new Set(["discord.com", "discordapp.com"])
const DISCORD_WEBHOOK_PATH_RE = /^\/api\/webhooks\/\d+\/[A-Za-z0-9._-]+\/?$/

export interface DeliverWatchAlertInput {
  readonly channel: WatchAlertChannel
  readonly title: string
  readonly detail: string
  readonly severity: WatchAlertSeverity
  readonly symbol?: string | null
  readonly eventType: string
}

export interface DeliverWatchAlertOptions {
  readonly env?: Readonly<Record<string, string | undefined>>
  readonly fetchImpl?: typeof fetch
  readonly timeoutMs?: number
}

interface ResolvedDeliveryCredentials {
  readonly telegramBotToken: string | null
  readonly telegramChatId: string | null
  readonly discordWebhookUrl: string | null
}

function readEnvTrimmed(
  env: Readonly<Record<string, string | undefined>>,
  key: string
): string | null {
  const raw = env[key]
  if (typeof raw !== "string") return null
  const trimmed = raw.trim()
  return trimmed.length > 0 ? trimmed : null
}

export function isAllowedDiscordWebhookUrl(raw: string | null): raw is string {
  if (!raw) return false
  try {
    const parsed = new URL(raw)
    if (parsed.protocol !== "https:") return false
    if (parsed.port !== "" || parsed.username !== "" || parsed.password !== "") return false
    if (!ALLOWED_DISCORD_WEBHOOK_HOSTS.has(parsed.hostname.toLowerCase())) return false
    return DISCORD_WEBHOOK_PATH_RE.test(parsed.pathname)
  } catch {
    return false
  }
}

function resolveDeliveryCredentials(
  env: Readonly<Record<string, string | undefined>> = process.env
): ResolvedDeliveryCredentials {
  const telegramBotToken =
    readEnvTrimmed(env, "WATCH_TELEGRAM_BOT_TOKEN") ?? readEnvTrimmed(env, "TELEGRAM_BOT_TOKEN")
  const telegramChatId =
    readEnvTrimmed(env, "WATCH_TELEGRAM_CHAT_ID") ?? readEnvTrimmed(env, "TELEGRAM_CHAT_ID")
  const discordWebhookRaw =
    readEnvTrimmed(env, "WATCH_DISCORD_WEBHOOK_URL") ?? readEnvTrimmed(env, "DISCORD_WEBHOOK_URL")
  const discordWebhookUrl = isAllowedDiscordWebhookUrl(discordWebhookRaw) ? discordWebhookRaw : null

  return {
    telegramBotToken,
    telegramChatId,
    discordWebhookUrl
  }
}

export function getAlertDeliveryStatus(
  env: Readonly<Record<string, string | undefined>> = process.env
): WatchAlertDeliveryStatus {
  const creds = resolveDeliveryCredentials(env)
  const telegramConfigured = Boolean(creds.telegramBotToken && creds.telegramChatId)
  const discordConfigured = Boolean(creds.discordWebhookUrl)
  const channels: string[] = ["in_app"]
  if (telegramConfigured) channels.push("telegram")
  if (discordConfigured) channels.push("discord")
  return {
    telegramConfigured,
    discordConfigured,
    channels
  }
}

export function escapeTelegramHtml(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
}

function severityTag(severity: WatchAlertSeverity): string {
  if (severity === "critical") return "[CRITICAL]"
  if (severity === "warn") return "[WARN]"
  return "[INFO]"
}

function discordColorForSeverity(severity: WatchAlertSeverity): number {
  if (severity === "critical") return 0xef4444
  if (severity === "warn") return 0xf59e0b
  return 0x38bdf8
}

export function formatTelegramAlertMessage(input: DeliverWatchAlertInput): string {
  const tag = escapeTelegramHtml(severityTag(input.severity))
  const title = escapeTelegramHtml(input.title.trim())
  const detail = escapeTelegramHtml(input.detail.trim())
  const metaParts = [`<code>${escapeTelegramHtml(input.eventType.trim().toUpperCase())}</code>`]
  if (input.symbol && input.symbol.trim()) {
    metaParts.push(`<code>${escapeTelegramHtml(input.symbol.trim().toUpperCase())}</code>`)
  }
  return `<b>${tag} ΦARK Watch · ${title}</b>\n${metaParts.join(" · ")}\n\n${detail}`
}

export function buildDiscordAlertPayload(input: DeliverWatchAlertInput): Record<string, unknown> {
  const fields: { readonly name: string; readonly value: string; readonly inline: boolean }[] = [
    { name: "Event", value: input.eventType.trim().toUpperCase(), inline: true },
    { name: "Severity", value: input.severity.toUpperCase(), inline: true }
  ]
  if (input.symbol && input.symbol.trim()) {
    fields.push({ name: "Symbol", value: input.symbol.trim().toUpperCase(), inline: true })
  }
  return {
    username: "ΦARK Watch Alerts",
    embeds: [
      {
        title: `${severityTag(input.severity)} ${input.title.trim()}`.slice(0, 256),
        description: input.detail.trim().slice(0, 4096),
        color: discordColorForSeverity(input.severity),
        fields,
        footer: { text: "ΦARK Macro Watch" },
        timestamp: new Date().toISOString()
      }
    ]
  }
}

function sanitizeErrorMessage(err: unknown, secrets: readonly (string | null)[]): string {
  const raw =
    err instanceof Error
      ? err.name === "AbortError"
        ? "Request timed out"
        : err.message
      : String(err)
  let clean = raw
  for (const s of secrets) {
    if (s && s.length > 4) {
      clean = clean.split(s).join("[redacted]")
    }
  }
  return clean.slice(0, 240)
}

async function fetchWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

export async function deliverWatchAlert(
  input: DeliverWatchAlertInput,
  options: DeliverWatchAlertOptions = {}
): Promise<WatchAlertDeliveryResult> {
  const env = options.env ?? process.env
  const fetchImpl = options.fetchImpl ?? fetch
  const timeoutMs = Math.max(500, Math.min(30_000, Math.floor(options.timeoutMs ?? DEFAULT_DELIVERY_TIMEOUT_MS)))
  const creds = resolveDeliveryCredentials(env)
  const secrets = [creds.telegramBotToken, creds.telegramChatId, creds.discordWebhookUrl]

  let telegramDelivered = false
  let discordDelivered = false
  const errors: WatchAlertDeliveryError[] = []

  const wantTelegram = input.channel === "telegram" || input.channel === "all"
  const wantDiscord = input.channel === "discord" || input.channel === "all"

  const tasks: Promise<void>[] = []

  if (wantTelegram) {
    if (!creds.telegramBotToken || !creds.telegramChatId) {
      errors.push({
        channel: "telegram",
        message: "Telegram alert delivery is not configured"
      })
    } else {
      const token = creds.telegramBotToken
      const chatId = creds.telegramChatId
      tasks.push(
        (async () => {
          try {
            const url = `https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`
            const res = await fetchWithTimeout(
              fetchImpl,
              url,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  chat_id: chatId,
                  text: formatTelegramAlertMessage(input),
                  parse_mode: "HTML",
                  disable_web_page_preview: true
                })
              },
              timeoutMs
            )
            if (res.status >= 200 && res.status < 300) {
              let apiOk = true
              let desc = ""
              try {
                const body = (await res.json()) as { readonly ok?: boolean; readonly description?: string }
                if (body && typeof body === "object" && body.ok === false) {
                  apiOk = false
                  desc = typeof body.description === "string" ? body.description : "Telegram API rejected request"
                }
              } catch (parseErr) {
                console.warn(
                  JSON.stringify({
                    level: "warn",
                    event: "telegram_alert_response_parse_failed",
                    status: res.status,
                    error: sanitizeErrorMessage(parseErr, secrets)
                  })
                )
                apiOk = true
              }
              if (apiOk) {
                telegramDelivered = true
              } else {
                errors.push({
                  channel: "telegram",
                  message: sanitizeErrorMessage(desc, secrets)
                })
              }
            } else {
              errors.push({
                channel: "telegram",
                message: `Telegram HTTP ${res.status}`
              })
            }
          } catch (err) {
            errors.push({
              channel: "telegram",
              message: sanitizeErrorMessage(err, secrets)
            })
          }
        })()
      )
    }
  }

  if (wantDiscord) {
    if (!creds.discordWebhookUrl) {
      errors.push({
        channel: "discord",
        message: "Discord webhook is not configured"
      })
    } else {
      const webhookUrl = creds.discordWebhookUrl
      tasks.push(
        (async () => {
          try {
            const res = await fetchWithTimeout(
              fetchImpl,
              webhookUrl,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(buildDiscordAlertPayload(input))
              },
              timeoutMs
            )
            if (res.status >= 200 && res.status < 300) {
              discordDelivered = true
            } else {
              errors.push({
                channel: "discord",
                message: `Discord HTTP ${res.status}`
              })
            }
          } catch (err) {
            errors.push({
              channel: "discord",
              message: sanitizeErrorMessage(err, secrets)
            })
          }
        })()
      )
    }
  }

  if (tasks.length > 0) {
    await Promise.all(tasks)
  }

  const deliveredChannels: string[] = ["in_app"]
  if (telegramDelivered) deliveredChannels.push("telegram")
  if (discordDelivered) deliveredChannels.push("discord")

  return {
    deliveredChannels,
    errors
  }
}
