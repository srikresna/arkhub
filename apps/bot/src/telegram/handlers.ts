import { InlineKeyboard, InputFile, type Bot, type Context } from "grammy"
import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm"
import {
  type PharkDatabase,
  botJobs,
  liveSessions,
  roles,
  telegramLinkCodes,
  telegramReminders,
  tradeJournalCharts,
  tradeJournals,
  tradingPlans,
  userRoles,
  users,
  weeklyChallengeParticipants,
  weeklyChallenges
} from "@phark/db"
import {
  computeJournalAnalytics,
  evaluateWeeklyChallenge,
  fetchForexFactoryFeed,
  getCurrentPeriodKey,
  getDateKeyInTz,
  getKillzoneSnapshot,
  type TradeDirection,
  type WeeklyChallengeRuleType
} from "@phark/shared"
import {
  handleActiveSessionMessage,
  handleCallbackQuery,
  sendReviewList,
  type CallbackDeps
} from "./callbacks"
import { formatHelpMessage, getAdminCommandMenu, getPublicCommandMenu } from "./catalog"
import { buildTelegramQuestButtons, registerTelegramQuestCommand } from "./commands"
import { buildTradesCsv, buildTradesPdf } from "./exporter"
import {
  formatBadgesMessage,
  formatHistoryPageView,
  formatKillzoneMessage,
  formatLeaderboardView,
  formatNewsMessage,
  formatOpenTradesView,
  formatPlansSummary,
  formatProfileMessage,
  formatQuestsMessage,
  formatSchedulerPanel,
  formatStatsMessage,
  formatTradeConfirmation,
  formatWeeklyReportMessage
} from "./formatters"
import { downloadAndSaveTelegramPhoto } from "./media"
import { isHashtagJournal, parseHashtagJournal } from "./parser"
import {
  buildLeaderboardRows,
  ensureWeekChallengesSeededDb,
  findMatchingDailyPlanId,
  findMemberByHandle,
  getSchedulerSettings,
  getWeeklyCommunityReport,
  loadUserQuestAttemptsFromDb,
  resolveBroadcastTargetChats,
  resolveTelegramMember,
  syncUserGamificationFromBot,
  updateSchedulerSettings,
  type LeaderboardCategory,
  type LeaderboardPeriod
} from "./services"
import {
  SlidingRateLimiter,
  countConsecutiveLossesToday,
  detectAssetClass,
  escapeHtml,
  formatWibDateTime,
  getDayNameId,
  getPeriodStartWib,
  normalizeSymbol,
  parseWeekdayInput
} from "./utils"
import { buildJournalPrompt, createJournalSession, WizardSessionStore } from "./wizards"

export { buildTelegramQuestButtons }

export interface TelegramHandlersOptions {
  bot: Bot
  botToken: string
  db: PharkDatabase
  webUrl: string
  mediaStorageDir: string
  botUsername?: string | null
  tmaShortName?: string | null
}

async function requireMember(ctx: Context, db: PharkDatabase) {
  const tgUserId = String(ctx.from?.id ?? "")
  if (!tgUserId) return null
  const member = await resolveTelegramMember(db, tgUserId)
  if (!member) {
    await ctx.reply(
      "🔒 Akun Telegram kamu belum terhubung ke ΦARK.\nBuat kode di halaman <b>Akun &amp; Koneksi</b> lalu ketik <code>/verify KODE</code>.",
      { parse_mode: "HTML" }
    )
    return null
  }
  return member
}

export async function syncTelegramCommandMenus(bot: Bot, db: PharkDatabase): Promise<void> {
  const publicMenu = getPublicCommandMenu()
  const adminMenu = getAdminCommandMenu()
  await bot.api.setMyCommands(publicMenu).catch(() => undefined)

  const adminRows = await db
    .select({ tgId: users.telegramUserId })
    .from(users)
    .innerJoin(userRoles, eq(userRoles.userId, users.id))
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .where(eq(roles.isAdmin, true))

  const uniqueAdminTgIds = Array.from(
    new Set(adminRows.map((r) => r.tgId).filter((id): id is string => Boolean(id)))
  )
  for (const tgId of uniqueAdminTgIds) {
    const numId = Number(tgId)
    if (!Number.isFinite(numId)) continue
    await bot.api
      .setMyCommands(adminMenu, { scope: { type: "chat", chat_id: numId } })
      .catch(() => undefined)
  }
}

export function registerTelegramHandlers(opts: TelegramHandlersOptions): { stop: () => void } {
  const { bot, botToken, db, webUrl, mediaStorageDir, botUsername, tmaShortName } = opts
  const sessions = new WizardSessionStore()
  const limiter = new SlidingRateLimiter(30, 60_000)

  const callbackDeps: CallbackDeps = {
    bot,
    botToken,
    db,
    webUrl,
    mediaStorageDir,
    sessions
  }

  bot.use(async (ctx, next) => {
    const uid = ctx.from?.id
    if (uid && !limiter.allow(uid)) {
      if (ctx.callbackQuery) {
        await ctx.answerCallbackQuery({ text: "⏳ Terlalu banyak request, tunggu sebentar." }).catch(() => undefined)
      } else {
        await ctx.reply("⏳ Terlalu banyak request. Tunggu beberapa detik lalu coba lagi.").catch(() => undefined)
      }
      return
    }
    await next()
  })

  registerTelegramQuestCommand({
    bot,
    db,
    webUrl,
    botUsername: botUsername ?? null,
    tmaShortName: tmaShortName ?? null
  })

  bot.command(["start", "help"], async (ctx) => {
    const tgUserId = String(ctx.from?.id ?? "")
    const member = tgUserId ? await resolveTelegramMember(db, tgUserId) : null
    const html = formatHelpMessage({
      isAdmin: Boolean(member?.isAdmin),
      isMentor: Boolean(member?.isMentor)
    })
    await ctx.reply(html, { parse_mode: "HTML" })
  })

  bot.command("verify", async (ctx) => {
    const code = ctx.match?.trim().toUpperCase()
    if (!code) {
      await ctx.reply(
        "Format: <code>/verify PHK-XXXXXX</code>\nBuat kode verifikasi di halaman <b>Akun &amp; Koneksi</b> di web ΦARK.",
        { parse_mode: "HTML" }
      )
      return
    }

    const [record] = await db
      .select()
      .from(telegramLinkCodes)
      .where(and(eq(telegramLinkCodes.code, code), isNull(telegramLinkCodes.usedAt)))

    if (!record || record.expiresAt.getTime() < Date.now()) {
      await ctx.reply(
        "❌ Kode verifikasi tidak ditemukan atau sudah kedaluwarsa. Buat kode baru di web ΦARK."
      )
      return
    }

    const tgUserId = String(ctx.from?.id ?? "")
    const tgUsername = ctx.from?.username ?? null

    const [existingLinked] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.telegramUserId, tgUserId))
      .limit(1)

    if (existingLinked && existingLinked.id !== record.userId) {
      await db
        .update(users)
        .set({ telegramUserId: null, telegramUsername: null, updatedAt: new Date() })
        .where(eq(users.id, existingLinked.id))
    }

    await db
      .update(users)
      .set({
        telegramUserId: tgUserId,
        telegramUsername: tgUsername,
        updatedAt: new Date()
      })
      .where(eq(users.id, record.userId))

    await db
      .update(telegramLinkCodes)
      .set({ usedAt: new Date() })
      .where(eq(telegramLinkCodes.code, code))

    const assigned = await db
      .select()
      .from(userRoles)
      .where(eq(userRoles.userId, record.userId))

    await db.insert(botJobs).values({
      id: crypto.randomUUID(),
      type: "sync_user_roles",
      payload: {
        userId: record.userId,
        previousRoleIds: [],
        nextRoleIds: assigned.map((a) => a.roleId),
        force: true
      },
      status: "pending",
      runAt: new Date()
    })

    await syncUserGamificationFromBot(db, record.userId)
    await syncTelegramCommandMenus(bot, db)

    await ctx.reply(
      "✅ <b>Akun Telegram terhubung ke ΦARK.</b>\nKetik /help untuk daftar perintah.",
      { parse_mode: "HTML" }
    )
  })

  bot.command("status", async (ctx) => {
    const member = await requireMember(ctx, db)
    if (!member) return

    const [trades, gam] = await Promise.all([
      db.select().from(tradeJournals).where(eq(tradeJournals.userId, member.user.id)),
      syncUserGamificationFromBot(db, member.user.id)
    ])

    const stats = computeJournalAnalytics(
      trades.map((t) => ({
        id: t.id,
        assetClass: t.assetClass,
        symbol: t.symbol,
        direction: t.direction,
        entryPrice: t.entryPrice,
        stopLoss: t.stopLoss,
        exitPrice: t.exitPrice,
        riskAmount: t.riskAmount,
        netPnl: t.netPnl,
        rMultiple: t.rMultiple,
        openedAt: t.openedAt.toISOString(),
        closedAt: t.closedAt ? t.closedAt.toISOString() : null
      }))
    )

    const roleNames = member.roles.map((r) => r.name).join(", ") || "Free"
    const rankStr = gam
      ? `Rank ${gam.summary.rank.roman} · ${gam.summary.rank.name} (${gam.summary.phiPoints.toLocaleString("en-US")} ΦP)`
      : "-"

    await ctx.reply(
      [
        `🏛 <b>ΦARK Status · ${escapeHtml(member.user.name)}</b>`,
        `Role: <code>${escapeHtml(roleNames)}</code>`,
        `Rank: <b>${escapeHtml(rankStr)}</b>`,
        `Journal: <b>${stats.totalTrades}</b> trades · Winrate <b>${stats.winrate}%</b> · Total <b>${stats.totalR >= 0 ? "+" : ""}${stats.totalR}R</b>`,
        gam ? `🔥 Daily Streak: <b>${gam.summary.dailyStreak.current} hari</b>` : ""
      ]
        .filter(Boolean)
        .join("\n"),
      { parse_mode: "HTML" }
    )
  })

  bot.command("journal", async (ctx) => {
    const member = await requireMember(ctx, db)
    if (!member || !ctx.from) return
    const sess = createJournalSession(
      member.user.id,
      ctx.chat.id,
      ctx.message?.message_thread_id
    )
    sessions.set(ctx.from.id, sess)
    const prompt = buildJournalPrompt(sess)
    await ctx.reply(prompt.text, { parse_mode: "HTML", reply_markup: prompt.keyboard })
  })

  bot.command("log", async (ctx) => {
    const member = await requireMember(ctx, db)
    if (!member) return

    const parts = (ctx.match ?? "").trim().split(/\s+/).filter(Boolean)
    if (parts.length < 2) {
      await ctx.reply(
        "Format: <code>/log NQ1! long [RR] [PNL]</code>\nContoh: <code>/log XAUUSD long 2.5 500</code>",
        { parse_mode: "HTML" }
      )
      return
    }

    const symbol = normalizeSymbol(parts[0])
    const dirRaw = parts[1].toLowerCase()
    const direction: TradeDirection | null =
      dirRaw === "long" || dirRaw === "buy"
        ? "long"
        : dirRaw === "short" || dirRaw === "sell"
          ? "short"
          : null

    if (!direction) {
      await ctx.reply("❌ Arah posisi harus <code>long</code>/<code>buy</code> atau <code>short</code>/<code>sell</code>.", {
        parse_mode: "HTML"
      })
      return
    }

    const rRaw = parts[2] !== undefined ? Number(parts[2]) : null
    const pnlRaw = parts[3] !== undefined ? Number(parts[3]) : null
    const rMultiple = rRaw !== null && !Number.isNaN(rRaw) ? rRaw : null
    const netPnl = pnlRaw !== null && !Number.isNaN(pnlRaw) ? pnlRaw : null

    const now = new Date()
    const assetClass = detectAssetClass(symbol)
    const matchedPlanId = await findMatchingDailyPlanId(db, member.user.id, symbol)

    const [created] = await db
      .insert(tradeJournals)
      .values({
        id: crypto.randomUUID(),
        userId: member.user.id,
        assetClass,
        symbol,
        direction,
        entryPrice: 0,
        rMultiple,
        netPnl,
        currency: "USD",
        openedAt: now,
        closedAt: rMultiple !== null || netPnl !== null ? now : null,
        metadata: {
          market: "futures",
          dailyPlanId: matchedPlanId ?? undefined,
          planAdherence: matchedPlanId ? "aligned" : "no_plan"
        },
        reviewStatus: "private"
      })
      .returning()

    const [gam, recentTrades] = await Promise.all([
      syncUserGamificationFromBot(db, member.user.id),
      db
        .select({
          openedAt: tradeJournals.openedAt,
          closedAt: tradeJournals.closedAt,
          rMultiple: tradeJournals.rMultiple,
          netPnl: tradeJournals.netPnl
        })
        .from(tradeJournals)
        .where(eq(tradeJournals.userId, member.user.id))
        .orderBy(desc(tradeJournals.openedAt))
        .limit(25)
    ])

    const msg = formatTradeConfirmation({
      trade: created,
      linkedPlan: Boolean(matchedPlanId),
      gamification: gam,
      consecutiveLossesToday: countConsecutiveLossesToday(recentTrades),
      webUrl
    })
    await ctx.reply(msg, { parse_mode: "HTML", link_preview_options: { is_disabled: true } })
  })

  bot.command("open", async (ctx) => {
    const member = await requireMember(ctx, db)
    if (!member) return
    const all = await db
      .select()
      .from(tradeJournals)
      .where(eq(tradeJournals.userId, member.user.id))
      .orderBy(desc(tradeJournals.openedAt))
    const openTrades = all.filter((t) => t.rMultiple === null && t.netPnl === null)
    const view = formatOpenTradesView(openTrades)
    await ctx.reply(view.text, { parse_mode: "HTML", reply_markup: view.keyboard })
  })

  bot.command("history", async (ctx) => {
    const member = await requireMember(ctx, db)
    if (!member) return
    const trades = await db
      .select()
      .from(tradeJournals)
      .where(eq(tradeJournals.userId, member.user.id))
      .orderBy(desc(tradeJournals.openedAt))
    const view = formatHistoryPageView(trades, 0, 5)
    await ctx.reply(view.text, { parse_mode: "HTML", reply_markup: view.keyboard })
  })

  bot.command("undo", async (ctx) => {
    const member = await requireMember(ctx, db)
    if (!member) return
    const [latest] = await db
      .select()
      .from(tradeJournals)
      .where(eq(tradeJournals.userId, member.user.id))
      .orderBy(desc(tradeJournals.createdAt))
      .limit(1)
    if (!latest) {
      await ctx.reply("📭 Belum ada trade untuk di-undo.")
      return
    }
    await db.delete(tradeJournals).where(eq(tradeJournals.id, latest.id))
    await syncUserGamificationFromBot(db, member.user.id)
    await ctx.reply(
      `🗑 Trade terakhir dihapus: <b>${escapeHtml(latest.symbol)} ${latest.direction.toUpperCase()}</b>.`,
      { parse_mode: "HTML" }
    )
  })

  bot.command("cancel", async (ctx) => {
    if (!ctx.from) return
    const existed = sessions.delete(ctx.from.id)
    await ctx.reply(
      existed
        ? "❌ Wizard / sesi edit aktif berhasil dibatalkan."
        : "Tidak ada wizard atau sesi edit yang sedang aktif."
    )
  })

  bot.command("plan", async (ctx) => {
    const member = await requireMember(ctx, db)
    if (!member) return
    const todayKey = getCurrentPeriodKey("daily")
    const weekKey = getCurrentPeriodKey("weekly")
    const plans = await db
      .select()
      .from(tradingPlans)
      .where(eq(tradingPlans.userId, member.user.id))
      .orderBy(desc(tradingPlans.updatedAt))
      .limit(20)
    const view = formatPlansSummary(plans, todayKey, weekKey)
    await ctx.reply(view.text, { parse_mode: "HTML", reply_markup: view.keyboard })
  })

  bot.command("review", async (ctx) => {
    const member = await requireMember(ctx, db)
    if (!member) return
    await sendReviewList(ctx, db, member.user.id)
  })

  bot.command("plans", async (ctx) => {
    const member = await requireMember(ctx, db)
    if (!member) return
    const todayKey = getCurrentPeriodKey("daily")
    const allToday = await db
      .select()
      .from(tradingPlans)
      .where(and(eq(tradingPlans.periodType, "daily"), eq(tradingPlans.periodKey, todayKey)))
      .orderBy(desc(tradingPlans.updatedAt))

    const userHasOwnPlan = allToday.some((p) => p.userId === member.user.id)
    if (!userHasOwnPlan && !member.isAdmin && !member.isMentor) {
      await ctx.reply(
        `🔒 <b>Anti-Bias Lock:</b> Kunci Daily Plan kamu untuk <code>${todayKey}</code> lewat /plan agar bias desk terbuka.`,
        { parse_mode: "HTML" }
      )
      return
    }

    if (allToday.length === 0) {
      await ctx.reply(`📭 Belum ada Community Daily Plan untuk hari ini (<code>${todayKey}</code>).`, {
        parse_mode: "HTML"
      })
      return
    }

    const recentAuthorIds = Array.from(new Set(allToday.slice(0, 6).map((p) => p.userId)))
    const planAuthors =
      recentAuthorIds.length > 0
        ? await db
            .select({ id: users.id, name: users.name, tg: users.telegramUsername })
            .from(users)
            .where(inArray(users.id, recentAuthorIds))
        : []

    const userMap = new Map(planAuthors.map((u) => [u.id, u.tg || u.name]))
    const bySymbol = new Map<string, { bull: number; bear: number; neut: number }>()
    for (const p of allToday) {
      const b = bySymbol.get(p.symbol) ?? { bull: 0, bear: 0, neut: 0 }
      if (p.bias === "bullish") b.bull += 1
      else if (p.bias === "bearish") b.bear += 1
      else b.neut += 1
      bySymbol.set(p.symbol, b)
    }

    const lines = [
      `🌐 <b>Community Daily Plans · ${todayKey}</b>`,
      `Total Plan: <b>${allToday.length}</b>`,
      "",
      "<b>Konsensus Bias:</b>"
    ]
    for (const [sym, counts] of Array.from(bySymbol.entries()).slice(0, 8)) {
      lines.push(`• <b>${escapeHtml(sym)}</b>: 🟢 ${counts.bull} Bull · 🔴 ${counts.bear} Bear · ⚪️ ${counts.neut} Neut`)
    }
    lines.push("", "<b>Plan Terbaru:</b>")
    for (const p of allToday.slice(0, 6)) {
      const handle = userMap.get(p.userId) ?? "Trader"
      const icon = p.bias === "bullish" ? "🟢" : p.bias === "bearish" ? "🔴" : "⚪️"
      lines.push(
        `${icon} <b>@${escapeHtml(handle)}</b> · <b>${escapeHtml(p.symbol)}</b> (${p.bias.toUpperCase()})\n   <i>${escapeHtml(p.narrative.slice(0, 85))}</i>`
      )
    }
    await ctx.reply(lines.join("\n"), { parse_mode: "HTML" })
  })

  bot.command(["killzone", "session"], async (ctx) => {
    const snap = getKillzoneSnapshot(new Date())
    await ctx.reply(formatKillzoneMessage(snap), { parse_mode: "HTML" })
  })

  bot.command("news", async (ctx) => {
    const tokens = (ctx.match ?? "").trim().split(/\s+/).filter(Boolean)
    let week: "this" | "next" = "this"
    let todayOnly = true
    let impactFilter: "all" | "high" | "high_medium" = "high_medium"
    let currencyFilter = "ALL"

    for (const raw of tokens) {
      const t = raw.toLowerCase()
      if (t === "week" || t === "thisweek") {
        todayOnly = false
        week = "this"
      } else if (t === "next" || t === "nextweek") {
        todayOnly = false
        week = "next"
      } else if (t === "today") {
        todayOnly = true
      } else if (t === "high" || t === "red") {
        impactFilter = "high"
      } else if (t === "all") {
        impactFilter = "all"
      } else if (t.length === 3) {
        currencyFilter = t.toUpperCase()
      }
    }

    const feed = await fetchForexFactoryFeed(week)
    const todayWib = getDateKeyInTz(new Date(), "Asia/Jakarta")
    const filtered = feed.events.filter((ev) => {
      if (todayOnly && getDateKeyInTz(new Date(ev.timestampMs), "Asia/Jakarta") !== todayWib) {
        return false
      }
      if (impactFilter === "high" && ev.impact !== "High") return false
      if (impactFilter === "high_medium" && ev.impact !== "High" && ev.impact !== "Medium") {
        return false
      }
      if (currencyFilter !== "ALL" && ev.country !== currencyFilter) return false
      return true
    })

    const scopeParts = [
      todayOnly ? "Hari Ini (WIB)" : week === "next" ? "Minggu Depan" : "Minggu Ini",
      impactFilter === "high" ? "High Only" : impactFilter === "high_medium" ? "High & Med" : "All Impact",
      currencyFilter !== "ALL" ? currencyFilter : null
    ].filter(Boolean)

    await ctx.reply(
      formatNewsMessage({
        events: filtered,
        scopeLabel: scopeParts.join(" · "),
        stale: feed.stale
      }),
      { parse_mode: "HTML" }
    )
  })

  bot.command("stats", async (ctx) => {
    const member = await requireMember(ctx, db)
    if (!member) return

    let targetUser = member.user
    let period: "all" | "week" | "month" = "all"
    let sessionFilter = ""
    let symbolFilter = ""

    const parts = (ctx.match ?? "").trim().split(/\s+/).filter(Boolean)
    for (const p of parts) {
      if (p.startsWith("@")) {
        const found = await findMemberByHandle(db, p)
        if (!found) {
          await ctx.reply(`📭 Member <b>${escapeHtml(p)}</b> tidak ditemukan.`, { parse_mode: "HTML" })
          return
        }
        targetUser = found
        continue
      }
      const low = p.toLowerCase()
      if (low === "week" || low === "weekly") period = "week"
      else if (low === "month" || low === "monthly") period = "month"
      else if (low === "all") period = "all"
      else if (["asia", "london", "nyam", "nypm"].includes(low)) {
        sessionFilter = low === "nyam" ? "NY AM" : low === "nypm" ? "NY PM" : low
      } else {
        symbolFilter = normalizeSymbol(p)
      }
    }

    let trades = await db
      .select()
      .from(tradeJournals)
      .where(eq(tradeJournals.userId, targetUser.id))
      .orderBy(desc(tradeJournals.openedAt))

    if (period !== "all") {
      const since = getPeriodStartWib(period)
      trades = trades.filter((t) => t.openedAt >= since)
    }
    if (symbolFilter) {
      trades = trades.filter((t) => t.symbol.toUpperCase() === symbolFilter)
    }
    if (sessionFilter) {
      trades = trades.filter((t) =>
        t.setupTags.some((tag) => tag.toLowerCase() === sessionFilter.toLowerCase())
      )
    }

    if (trades.length === 0) {
      await ctx.reply("📭 Belum ada trade yang tercatat untuk filter ini.")
      return
    }

    const analytics = computeJournalAnalytics(
      trades.map((t) => ({
        id: t.id,
        assetClass: t.assetClass,
        symbol: t.symbol,
        direction: t.direction,
        entryPrice: t.entryPrice,
        stopLoss: t.stopLoss,
        exitPrice: t.exitPrice,
        riskAmount: t.riskAmount,
        netPnl: t.netPnl,
        rMultiple: t.rMultiple,
        openedAt: t.openedAt.toISOString(),
        closedAt: t.closedAt ? t.closedAt.toISOString() : null
      }))
    )

    const scopeParts = [
      period === "week" ? "Minggu Ini" : period === "month" ? "Bulan Ini" : "All-Time",
      symbolFilter || null,
      sessionFilter || null
    ].filter(Boolean)

    const handle = targetUser.telegramUsername || targetUser.discordUsername || targetUser.name
    await ctx.reply(
      formatStatsMessage({
        handle,
        scopeLabel: scopeParts.join(" · "),
        analytics,
        trades
      }),
      { parse_mode: "HTML" }
    )
  })

  bot.command("profile", async (ctx) => {
    const member = await requireMember(ctx, db)
    if (!member) return
    const gam = await syncUserGamificationFromBot(db, member.user.id)
    if (!gam) return
    const roleNames = member.roles.map((r) => r.name).join(", ") || "Free"
    await ctx.reply(formatProfileMessage(member.handle, roleNames, gam.summary), {
      parse_mode: "HTML"
    })
  })

  bot.command("quests", async (ctx) => {
    const member = await requireMember(ctx, db)
    if (!member) return
    const gam = await syncUserGamificationFromBot(db, member.user.id)
    if (!gam) return
    await ctx.reply(formatQuestsMessage(gam.summary), { parse_mode: "HTML" })
  })

  bot.command("badges", async (ctx) => {
    const member = await requireMember(ctx, db)
    if (!member) return
    const gam = await syncUserGamificationFromBot(db, member.user.id)
    if (!gam) return
    await ctx.reply(formatBadgesMessage(gam.summary), { parse_mode: "HTML" })
  })

  bot.command("challenge", async (ctx) => {
    const member = await requireMember(ctx, db)
    if (!member) return

    const weekKey = getCurrentPeriodKey("weekly")
    await ensureWeekChallengesSeededDb(db, weekKey)

    const [list, userTrades, userPlans, userQuestAttempts] = await Promise.all([
      db.select().from(weeklyChallenges).where(eq(weeklyChallenges.weekKey, weekKey)),
      db.select().from(tradeJournals).where(eq(tradeJournals.userId, member.user.id)),
      db.select().from(tradingPlans).where(eq(tradingPlans.userId, member.user.id)),
      loadUserQuestAttemptsFromDb(db, member.user.id)
    ])

    const challengeIds = list.map((c) => c.id)
    const userTradeIds = userTrades.map((t) => t.id)
    const [parts, userCharts] = await Promise.all([
      challengeIds.length > 0
        ? db
            .select()
            .from(weeklyChallengeParticipants)
            .where(inArray(weeklyChallengeParticipants.challengeId, challengeIds))
        : Promise.resolve([]),
      userTradeIds.length > 0
        ? db
            .select({ journalId: tradeJournalCharts.journalId, phase: tradeJournalCharts.phase })
            .from(tradeJournalCharts)
            .where(inArray(tradeJournalCharts.journalId, userTradeIds))
        : Promise.resolve([])
    ])

    const chartMap = new Map<string, string[]>()
    for (const c of userCharts) {
      const arr = chartMap.get(c.journalId) ?? []
      arr.push(c.phase)
      chartMap.set(c.journalId, arr)
    }
    const tradeInputs = userTrades.map((t) => ({
      id: t.id,
      openedAt: t.openedAt,
      rMultiple: t.rMultiple,
      reviewStatus: t.reviewStatus,
      metadata: t.metadata ?? null,
      chartPhases: chartMap.get(t.id) ?? []
    }))
    const planInputs = userPlans.map((p) => ({
      id: p.id,
      periodType: p.periodType,
      periodKey: p.periodKey,
      symbol: p.symbol,
      bias: p.bias,
      version: p.version,
      reviewOutcome: p.reviewOutcome,
      createdAt: p.createdAt,
      reviewedAt: p.reviewedAt,
      keyLevels: p.keyLevels,
      invalidation: p.invalidation,
      executionTrigger: p.executionTrigger
    }))

    const kb = new InlineKeyboard()
    const lines = [
      `⚔️ <b>ΦARK Weekly Challenges</b> (<code>${weekKey}</code>)`,
      ""
    ]

    for (const ch of list) {
      const chParts = parts.filter((p) => p.challengeId === ch.id)
      const joined = chParts.some((p) => p.userId === member.user.id)
      const ev = evaluateWeeklyChallenge(
        ch.ruleType as WeeklyChallengeRuleType,
        ch.target,
        ch.weekKey,
        tradeInputs,
        planInputs,
        userQuestAttempts
      )
      const statusStr = ev.completed
        ? "✅ Selesai"
        : joined
          ? `🔥 Joined (${ev.progress}/${ev.target})`
          : "▫️ Belum join"
      lines.push(
        `<b>${escapeHtml(ch.titleId)}</b> (+${ch.rewardPoints} ΦP · ${chParts.length} peserta)`,
        `<i>${escapeHtml(ch.descriptionId)}</i>`,
        `Status kamu: <b>${statusStr}</b>`,
        ""
      )
      if (!joined) {
        kb.text(`⚔️ Join: ${ch.titleId.slice(0, 26)}`, `ch:join:${ch.id}`).row()
      }
    }

    await ctx.reply(lines.join("\n"), {
      parse_mode: "HTML",
      reply_markup: kb.inline_keyboard.length > 0 ? kb : undefined
    })
  })

  bot.command("leaderboard", async (ctx) => {
    const member = await requireMember(ctx, db)
    if (!member) return
    const tokens = (ctx.match ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean)
    let period: LeaderboardPeriod = "month"
    let category: LeaderboardCategory = "phi"
    for (const t of tokens) {
      if (t === "all" || t === "alltime") period = "all"
      else if (t === "month" || t === "monthly") period = "month"
      else if (t === "accuracy" || t === "plan") category = "accuracy"
      else if (t === "rr" || t === "r") category = "rr"
      else if (t === "streak") category = "streak"
      else if (t === "phi" || t === "xp") category = "phi"
    }
    const rows = await buildLeaderboardRows(db, period, category)
    const view = formatLeaderboardView(rows, period, category)
    await ctx.reply(view.text, { parse_mode: "HTML", reply_markup: view.keyboard })
  })

  bot.command("report", async (ctx) => {
    const member = await requireMember(ctx, db)
    if (!member) return
    const report = await getWeeklyCommunityReport(db)
    await ctx.reply(formatWeeklyReportMessage(report), { parse_mode: "HTML" })
  })

  bot.command("export", async (ctx) => {
    const member = await requireMember(ctx, db)
    if (!member) return
    const tokens = (ctx.match ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean)
    let format: "csv" | "pdf" = "csv"
    let period: "all" | "week" | "month" = "all"
    for (const t of tokens) {
      if (t === "pdf") format = "pdf"
      else if (t === "csv") format = "csv"
      else if (t === "week" || t === "weekly") period = "week"
      else if (t === "month" || t === "monthly") period = "month"
      else if (t === "all") period = "all"
    }

    let trades = await db
      .select()
      .from(tradeJournals)
      .where(eq(tradeJournals.userId, member.user.id))
      .orderBy(desc(tradeJournals.openedAt))
    if (period !== "all") {
      const since = getPeriodStartWib(period)
      trades = trades.filter((t) => t.openedAt >= since)
    }

    if (trades.length === 0) {
      await ctx.reply("📭 Tidak ada trade untuk di-export pada periode ini.")
      return
    }

    const safeHandle = member.handle.replace(/[^a-zA-Z0-9_-]/g, "") || "trader"
    const suffix = period === "all" ? "" : `_${period}`
    if (format === "pdf") {
      const analytics = computeJournalAnalytics(
        trades.map((t) => ({
          id: t.id,
          assetClass: t.assetClass,
          symbol: t.symbol,
          direction: t.direction,
          entryPrice: t.entryPrice,
          stopLoss: t.stopLoss,
          exitPrice: t.exitPrice,
          riskAmount: t.riskAmount,
          netPnl: t.netPnl,
          rMultiple: t.rMultiple,
          openedAt: t.openedAt.toISOString(),
          closedAt: t.closedAt ? t.closedAt.toISOString() : null
        }))
      )
      const bytes = buildTradesPdf(member.handle, period, trades, analytics)
      await ctx.replyWithDocument(new InputFile(bytes, `phark_journal_${safeHandle}${suffix}.pdf`), {
        caption: `📊 Export Jurnal ΦARK (PDF · ${trades.length} trades)`
      })
      return
    }

    const bytes = buildTradesCsv(trades)
    await ctx.replyWithDocument(new InputFile(bytes, `phark_journal_${safeHandle}${suffix}.csv`), {
      caption: `📊 Export Jurnal ΦARK (CSV · ${trades.length} trades)`
    })
  })

  bot.command("schedule", async (ctx) => {
    const member = await requireMember(ctx, db)
    if (!member) return

    const sessionsList = await db.select().from(liveSessions).orderBy(asc(liveSessions.startsAt))
    const now = Date.now()
    const visible = sessionsList
      .filter((s) => s.endsAt.getTime() >= now)
      .filter(
        (s) =>
          member.isAdmin ||
          s.allowedRoleIds.length === 0 ||
          s.allowedRoleIds.some((rid) => member.roleIds.includes(rid))
      )
      .slice(0, 6)

    if (visible.length === 0) {
      await ctx.reply("📭 Belum ada jadwal sesi live mendatang untuk role kamu.")
      return
    }

    const body = visible
      .map(
        (s) =>
          `• <b>${escapeHtml(s.title)}</b> (${escapeHtml(s.mentorName)})\n  🕒 <code>${formatWibDateTime(s.startsAt)}</code>\n  🔗 ${escapeHtml(s.joinUrl)}`
      )
      .join("\n\n")

    await ctx.reply(`📡 <b>ΦARK Upcoming Live Sessions (WIB)</b>\n\n${body}`, {
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true }
    })
  })

  bot.command("reminder", async (ctx) => {
    const member = await requireMember(ctx, db)
    if (!member) return

    const isGroup = ctx.chat.type !== "private"
    const chatId = String(ctx.chat.id)
    const threadId = ctx.message?.message_thread_id ?? null
    const id = isGroup
      ? threadId
        ? `chat:${chatId}:${threadId}`
        : `chat:${chatId}`
      : `user:${member.user.id}`
    const label = isGroup ? "Community Reminder" : "Daily Reminder"

    if (isGroup && !member.isAdmin) {
      await ctx.reply("🔒 Hanya Admin yang bisa mengubah reminder grup komunitas.")
      return
    }

    const parts = (ctx.match ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean)
    if (parts[0] === "on") {
      const hourParsed = parts[1] !== undefined ? Number(parts[1]) : 20
      const hourWib =
        Number.isInteger(hourParsed) && hourParsed >= 0 && hourParsed <= 23 ? hourParsed : 20
      await db
        .insert(telegramReminders)
        .values({
          id,
          userId: isGroup ? null : member.user.id,
          chatId,
          threadId,
          isCommunity: isGroup,
          enabled: true,
          hourWib,
          updatedAt: new Date()
        })
        .onConflictDoUpdate({
          target: telegramReminders.id,
          set: {
            chatId,
            threadId,
            enabled: true,
            hourWib,
            updatedAt: new Date()
          }
        })
      await ctx.reply(
        `🔔 <b>${label} aktif</b> setiap jam <b>${String(hourWib).padStart(2, "0")}:00 WIB</b>.`,
        { parse_mode: "HTML" }
      )
      return
    }

    if (parts[0] === "off") {
      await db
        .update(telegramReminders)
        .set({ enabled: false, updatedAt: new Date() })
        .where(eq(telegramReminders.id, id))
      await ctx.reply(`🔕 ${label} dinonaktifkan.`)
      return
    }

    const [pref] = await db
      .select()
      .from(telegramReminders)
      .where(eq(telegramReminders.id, id))
      .limit(1)

    if (!pref || !pref.enabled) {
      await ctx.reply(
        `🔕 <b>${label} belum aktif.</b>\n\nGunakan:\n• <code>/reminder on</code> (default 20:00 WIB)\n• <code>/reminder on 19</code> (jam 19:00 WIB)\n• <code>/reminder off</code>`,
        { parse_mode: "HTML" }
      )
      return
    }

    await ctx.reply(
      `🔔 <b>${label} aktif:</b> setiap <b>${String(pref.hourWib).padStart(2, "0")}:00 WIB</b>.\nGunakan <code>/reminder off</code> untuk menonaktifkan atau <code>/reminder on 21</code> untuk ubah jam.`,
      { parse_mode: "HTML" }
    )
  })

  bot.command("pending", async (ctx) => {
    const member = await requireMember(ctx, db)
    if (!member) return
    if (!member.isMentor) {
      await ctx.reply("🔒 Perintah ini hanya tersedia untuk Mentor &amp; Admin ΦARK.", {
        parse_mode: "HTML"
      })
      return
    }

    const pendingRows = await db
      .select()
      .from(tradeJournals)
      .where(eq(tradeJournals.reviewStatus, "submitted"))
      .orderBy(asc(tradeJournals.submittedAt))
      .limit(12)

    if (pendingRows.length === 0) {
      await ctx.reply("✅ Antrean Mentor Review bersih. Tidak ada eksekusi menunggu.")
      return
    }

    const pendingUserIds = Array.from(new Set(pendingRows.map((tr) => tr.userId)))
    const pendingUsers =
      pendingUserIds.length > 0
        ? await db
            .select({ id: users.id, name: users.name, tg: users.telegramUsername })
            .from(users)
            .where(inArray(users.id, pendingUserIds))
        : []

    const userMap = new Map(pendingUsers.map((u) => [u.id, u.tg || u.name]))
    const lines = [
      `📥 <b>Antrean Mentor Review (${pendingRows.length})</b>`,
      ""
    ]
    pendingRows.forEach((tr, idx) => {
      const handle = userMap.get(tr.userId) ?? "Trader"
      const rr = tr.rMultiple !== null ? ` (${tr.rMultiple >= 0 ? "+" : ""}${tr.rMultiple}R)` : ""
      lines.push(
        `${idx + 1}. <b>@${escapeHtml(handle)}</b> · <b>${escapeHtml(tr.symbol)}</b> ${tr.direction.toUpperCase()}${rr}\n   <a href="${webUrl}/admin/reviews">Buka di ΦARK Desk</a>`
      )
    })

    await ctx.reply(lines.join("\n"), {
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true }
    })
  })

  bot.command("scheduler", async (ctx) => {
    const member = await requireMember(ctx, db)
    if (!member) return
    if (!member.isAdmin) {
      await ctx.reply("🔒 Hanya Admin ΦARK yang dapat mengatur Auto-Scheduler.")
      return
    }

    const args = (ctx.match ?? "").trim().split(/\s+/).filter(Boolean)
    if (args.length > 0) {
      const sub = args[0].toLowerCase()
      if (sub === "target") {
        if ((args[1] ?? "").toLowerCase() === "here") {
          await updateSchedulerSettings(db, {
            targetChatId: String(ctx.chat.id),
            targetThreadId: ctx.message?.message_thread_id ?? null,
            updatedBy: member.user.id
          })
        } else if (args[1]) {
          const threadVal = args[2] ? Number(args[2]) : null
          await updateSchedulerSettings(db, {
            targetChatId: args[1],
            targetThreadId: threadVal && Number.isInteger(threadVal) ? threadVal : null,
            updatedBy: member.user.id
          })
        }
      } else if (sub === "report" && args.length >= 3) {
        const day = parseWeekdayInput(args[1])
        const hour = Number(args[2])
        if (day === null || !Number.isInteger(hour) || hour < 0 || hour > 23) {
          await ctx.reply(
            "❌ Format salah. Contoh: <code>/scheduler report sun 20</code> (hari: sun/mon/.../sat, jam 0-23 WIB).",
            { parse_mode: "HTML" }
          )
          return
        }
        await updateSchedulerSettings(db, {
          weeklyReportDay: day,
          weeklyReportHourWib: hour,
          updatedBy: member.user.id
        })
        await ctx.reply(
          `✅ Jadwal Weekly Report diperbarui ke <b>${getDayNameId(day)} ${String(hour).padStart(2, "0")}:00 WIB</b>.`,
          { parse_mode: "HTML" }
        )
      } else if (sub === "challenge" && args.length >= 2) {
        const hour = Number(args[1])
        if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
          await ctx.reply("❌ Jam harus 0-23 WIB. Contoh: <code>/scheduler challenge 8</code>", {
            parse_mode: "HTML"
          })
          return
        }
        await updateSchedulerSettings(db, {
          challengeAnnounceHourWib: hour,
          updatedBy: member.user.id
        })
        await ctx.reply(
          `✅ Jadwal pengumuman Weekly Challenge diperbarui ke <b>Senin ${String(hour).padStart(2, "0")}:00 WIB</b>.`,
          { parse_mode: "HTML" }
        )
      } else if (sub === "news" && args.length >= 2) {
        const mins = Number(args[1])
        if (!Number.isInteger(mins) || mins < 5 || mins > 180) {
          await ctx.reply(
            "❌ Menit harus 5-180. Contoh: <code>/scheduler news 30 USD,EUR,GBP</code> atau <code>/scheduler news 30 ALL</code>.",
            { parse_mode: "HTML" }
          )
          return
        }
        let currencies: string[] | undefined
        if (args[2]) {
          currencies =
            args[2].toUpperCase() === "ALL"
              ? []
              : args[2]
                  .split(",")
                  .map((c) => c.trim().toUpperCase())
                  .filter(Boolean)
        }
        await updateSchedulerSettings(db, {
          newsAlertMinutesBefore: mins,
          ...(currencies !== undefined ? { newsAlertCurrencies: currencies } : {}),
          updatedBy: member.user.id
        })
        await ctx.reply(
          `✅ High-Impact News Alert diperbarui ke <b>H-${mins} menit</b>${currencies !== undefined ? ` (${currencies.length > 0 ? currencies.join(", ") : "ALL"})` : ""}.`,
          { parse_mode: "HTML" }
        )
      }
    }

    const [settings, allRoles] = await Promise.all([
      getSchedulerSettings(db),
      db.select().from(roles)
    ])
    const fallbackChats = Array.from(
      new Set(allRoles.map((r) => r.broadcastTelegramChatId).filter(Boolean) as string[])
    )
    const panel = formatSchedulerPanel(settings, fallbackChats)
    await ctx.reply(panel.text, { parse_mode: "HTML", reply_markup: panel.keyboard })
  })

  bot.command("broadcast", async (ctx) => {
    const member = await requireMember(ctx, db)
    if (!member) return
    if (!member.isAdmin) {
      await ctx.reply("🔒 Hanya Admin ΦARK yang dapat mengirim broadcast.")
      return
    }
    const content = (ctx.match ?? "").trim()
    if (!content) {
      await ctx.reply("Format: <code>/broadcast Pesan pengumuman untuk komunitas</code>", {
        parse_mode: "HTML"
      })
      return
    }

    const settings = await getSchedulerSettings(db)
    const targets = await resolveBroadcastTargetChats(db, settings)
    if (targets.length === 0) {
      await ctx.reply(
        "⚠️ Target chat belum diset. Jalankan <code>/scheduler target here</code> di grup komunitas atau atur Broadcast Chat ID di Role Admin.",
        { parse_mode: "HTML" }
      )
      return
    }

    const html = `📢 <b>ΦARK Announcement</b>\n\n${escapeHtml(content)}`
    let delivered = 0
    for (const target of targets) {
      try {
        await bot.api.sendMessage(target.chatId, html, {
          parse_mode: "HTML",
          message_thread_id: target.threadId
        })
        delivered += 1
      } catch {}
    }

    await ctx.reply(`✅ Broadcast terkirim ke <b>${delivered}/${targets.length}</b> target chat.`, {
      parse_mode: "HTML"
    })
  })

  bot.on("callback_query:data", async (ctx) => {
    await handleCallbackQuery(ctx, callbackDeps)
  })

  bot.on("message", async (ctx) => {
    const tgUserId = ctx.from?.id
    if (!tgUserId) return

    const text = (ctx.message?.text ?? ctx.message?.caption ?? "").trim()
    if (text.startsWith("/")) return

    if (isHashtagJournal(text)) {
      const member = await requireMember(ctx, db)
      if (!member) return
      const parsed = parseHashtagJournal(text)
      if (parsed.error || !parsed.entry) {
        await ctx.reply(`❌ ${parsed.error}`, { parse_mode: "HTML" })
        return
      }
      const entry = parsed.entry
      const now = new Date()
      const matchedPlanId = await findMatchingDailyPlanId(db, member.user.id, entry.symbol)
      const tradeId = crypto.randomUUID()
      const [created] = await db
        .insert(tradeJournals)
        .values({
          id: tradeId,
          userId: member.user.id,
          assetClass: entry.assetClass,
          symbol: entry.symbol,
          direction: entry.direction,
          entryPrice: 0,
          rMultiple: entry.rMultiple,
          netPnl: entry.netPnl,
          currency: "USD",
          openedAt: now,
          closedAt: entry.outcome === "OPEN" ? null : now,
          setupTags: entry.session ? [entry.session] : [],
          notes: entry.notes || entry.confluence || null,
          metadata: {
            market: "futures",
            bias: entry.bias ?? undefined,
            confluence: entry.confluence ?? undefined,
            dailyPlanId: matchedPlanId ?? undefined,
            planAdherence: matchedPlanId ? "aligned" : "no_plan"
          },
          reviewStatus: "private"
        })
        .returning()

      let hasScreenshot = false
      const photos = ctx.message?.photo ?? []
      const doc = ctx.message?.document
      const imgFileId =
        photos.length > 0
          ? photos[photos.length - 1].file_id
          : doc && doc.mime_type?.startsWith("image/")
            ? doc.file_id
            : null
      if (imgFileId) {
        const saved = await downloadAndSaveTelegramPhoto(
          bot,
          botToken,
          imgFileId,
          mediaStorageDir
        )
        if (saved) {
          await db.insert(tradeJournalCharts).values({
            id: crypto.randomUUID(),
            journalId: tradeId,
            timeframe: "M15",
            phase: "ltf",
            imageUrl: saved.imageUrl,
            thumbUrl: saved.thumbUrl,
            width: saved.width,
            height: saved.height,
            sizeBytes: saved.sizeBytes,
            caption: entry.session ? `${entry.session} chart` : "Telegram chart",
            sortOrder: 0
          })
          hasScreenshot = true
        }
      }

      const [gam, recentTrades] = await Promise.all([
        syncUserGamificationFromBot(db, member.user.id),
        db
          .select({
            openedAt: tradeJournals.openedAt,
            closedAt: tradeJournals.closedAt,
            rMultiple: tradeJournals.rMultiple,
            netPnl: tradeJournals.netPnl
          })
          .from(tradeJournals)
          .where(eq(tradeJournals.userId, member.user.id))
          .orderBy(desc(tradeJournals.openedAt))
          .limit(25)
      ])
      const msg = formatTradeConfirmation({
        trade: created,
        hasScreenshot,
        linkedPlan: Boolean(matchedPlanId),
        gamification: gam,
        consecutiveLossesToday: countConsecutiveLossesToday(recentTrades),
        webUrl
      })
      await ctx.reply(msg, { parse_mode: "HTML", link_preview_options: { is_disabled: true } })
      return
    }

    const active = sessions.get(tgUserId)
    if (active) {
      await handleActiveSessionMessage(ctx, callbackDeps, active)
    }
  })

  bot.catch((err) => {
    console.error("Telegram bot handler error:", err.error)
  })

  return {
    stop: () => sessions.stop()
  }
}
