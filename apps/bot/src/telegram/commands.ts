import { InlineKeyboard, type Bot } from "grammy"
import type { PharkDatabase } from "@phark/db"
import { loadActiveDailyQuest } from "./services"
import { escapeHtml } from "./utils"

export type TelegramChatType = "private" | "group" | "supergroup" | "channel"

export interface TelegramQuestButton {
  readonly text: string
  readonly url?: string
  readonly web_app?: { readonly url: string }
}

export interface BuildTelegramQuestButtonsOptions {
  readonly isGroupChat?: boolean
  readonly chatType?: TelegramChatType
  readonly slug: string
  readonly webUrl: string
  readonly botUsername?: string | null
  readonly tmaShortName?: string | null
}

export interface TelegramQuestTeaserInput {
  readonly questNumber: number | null
  readonly slug: string
  readonly title: string
  readonly difficulty?: string | null
  readonly sessionLabel?: string | null
  readonly webUrl: string
}

export interface RegisterTelegramQuestCommandOptions {
  readonly bot: Bot
  readonly db: PharkDatabase
  readonly webUrl: string
  readonly botUsername?: string | null
  readonly tmaShortName?: string | null
}

function normalizeBaseUrl(webUrl: string): string {
  return webUrl.trim().replace(/\/+$/, "")
}

export function formatQuestNumberTag(questNumber: number | null | undefined): string {
  if (typeof questNumber !== "number" || !Number.isFinite(questNumber) || questNumber <= 0) {
    return ""
  }
  return `#${String(Math.floor(questNumber)).padStart(3, "0")}`
}

export function buildTelegramQuestButtons(
  opts: BuildTelegramQuestButtonsOptions
): Array<TelegramQuestButton> {
  const baseUrl = normalizeBaseUrl(opts.webUrl)
  const encodedSlug = encodeURIComponent(opts.slug.trim())
  const publicUrl = `${baseUrl}/q/${encodedSlug}`
  const isGroup =
    opts.isGroupChat === true ||
    (opts.chatType !== undefined && opts.chatType !== "private") ||
    (opts.isGroupChat !== false && opts.chatType === undefined)

  if (!isGroup) {
    return [
      {
        text: "Play Mini App",
        web_app: { url: `${baseUrl}/tma/quest/${encodedSlug}` }
      },
      {
        text: "Open on Web",
        url: publicUrl
      }
    ]
  }

  const cleanBotUsername = (opts.botUsername ?? "").trim().replace(/^@/, "")
  const cleanShortName = (opts.tmaShortName ?? "").trim().replace(/^\/+|\/+$/g, "")

  if (cleanBotUsername.length > 0 && cleanShortName.length > 0) {
    return [
      {
        text: "Play in Telegram",
        url: `https://t.me/${encodeURIComponent(cleanBotUsername)}/${encodeURIComponent(cleanShortName)}?startapp=${encodedSlug}`
      },
      {
        text: "Open on Web",
        url: publicUrl
      }
    ]
  }

  return [
    {
      text: "Play Blind Chart Quest",
      url: publicUrl
    }
  ]
}

export function buildTelegramQuestInlineKeyboard(
  buttons: ReadonlyArray<TelegramQuestButton>
): InlineKeyboard {
  const kb = new InlineKeyboard()
  for (const btn of buttons) {
    if (btn.web_app) {
      kb.webApp(btn.text, btn.web_app.url)
    } else if (btn.url) {
      kb.url(btn.text, btn.url)
    }
  }
  return kb
}

export function formatTelegramDailyQuestHtml(quest: TelegramQuestTeaserInput): string {
  const baseUrl = normalizeBaseUrl(quest.webUrl)
  const encodedSlug = encodeURIComponent(quest.slug.trim())
  const publicUrl = `${baseUrl}/q/${encodedSlug}`
  const numberTag = formatQuestNumberTag(quest.questNumber)
  const header = numberTag
    ? `🎯 <b>ΦARK Daily Chart Quest · ${numberTag}</b>`
    : "🎯 <b>ΦARK Daily Chart Quest</b>"

  const metaParts: string[] = []
  if (quest.difficulty?.trim()) {
    metaParts.push(quest.difficulty.trim().toUpperCase())
  }
  if (quest.sessionLabel?.trim()) {
    metaParts.push(quest.sessionLabel.trim())
  }

  const lines = [
    header,
    `<b>${escapeHtml(quest.title)}</b>`,
    metaParts.length > 0 ? `<i>${escapeHtml(metaParts.join(" · "))}</i>` : null,
    "",
    "Evaluasi struktur HTF · MTF · LTF tanpa spoiler ticker, tentukan skenario risiko, lalu kalibrasi keyakinanmu sebelum unmask.",
    `<a href="${escapeHtml(publicUrl)}">${escapeHtml(publicUrl)}</a>`
  ]

  return lines.filter((line): line is string => line !== null).join("\n")
}

export function registerTelegramQuestCommand(opts: RegisterTelegramQuestCommandOptions): void {
  const { bot, db, webUrl, botUsername, tmaShortName } = opts

  bot.command("quest", async (ctx) => {
    const activeQuest = await loadActiveDailyQuest(db)
    if (!activeQuest) {
      await ctx.reply("📭 Belum ada Daily Chart Quest aktif saat ini.")
      return
    }

    const rawChatType = ctx.chat?.type
    const chatType: TelegramChatType =
      rawChatType === "private" ||
      rawChatType === "group" ||
      rawChatType === "supergroup" ||
      rawChatType === "channel"
        ? rawChatType
        : "group"
    const isGroupChat = chatType !== "private"
    const resolvedBotUsername = ctx.me?.username || botUsername || ""

    const buttons = buildTelegramQuestButtons({
      isGroupChat,
      chatType,
      slug: activeQuest.slug,
      webUrl,
      botUsername: resolvedBotUsername,
      tmaShortName: tmaShortName ?? null
    })

    const html = formatTelegramDailyQuestHtml({
      questNumber: activeQuest.questNumber,
      slug: activeQuest.slug,
      title: activeQuest.title,
      difficulty: activeQuest.difficulty,
      sessionLabel: activeQuest.sessionLabel,
      webUrl
    })

    await ctx.reply(html, {
      parse_mode: "HTML",
      reply_markup: buildTelegramQuestInlineKeyboard(buttons)
    })
  })
}
