import { InlineKeyboard, type Bot, type Context } from "grammy"
import { and, desc, eq } from "drizzle-orm"
import {
  type PharkDatabase,
  roles,
  tradeJournalCharts,
  tradeJournals,
  tradingPlans,
  weeklyChallengeParticipants
} from "@phark/db"
import {
  getCurrentPeriodKey,
  type AssetClass,
  type PlanBias,
  type PlanPeriodType,
  type PlanReviewOutcome,
  type TradeDirection
} from "@phark/shared"
import {
  formatEditTradeMenu,
  formatHistoryPageView,
  formatLeaderboardView,
  formatSchedulerPanel,
  formatTradeConfirmation,
  formatWeeklyReportMessage
} from "./formatters"
import { downloadAndSaveTelegramPhoto } from "./media"
import { buildChallengeAnnouncementHtml, buildUpcomingNewsAlertPreview } from "./scheduler"
import {
  buildLeaderboardRows,
  findMatchingDailyPlanId,
  getSchedulerSettings,
  getWeeklyCommunityReport,
  resolveBroadcastTargetChats,
  resolveTelegramMember,
  syncUserGamificationFromBot,
  updateSchedulerSettings,
  type LeaderboardCategory,
  type LeaderboardPeriod
} from "./services"
import type {
  ActiveSession,
  EditTradeSession,
  JournalWizardSession,
  PlanWizardSession,
  ReviewWizardSession,
  TradeOutcomeChoice
} from "./types"
import {
  countConsecutiveLossesToday,
  detectAssetClass,
  escapeHtml,
  normalizeSymbol,
  truncateText
} from "./utils"
import {
  buildJournalPrompt,
  buildPlanPrompt,
  buildReviewPrompt,
  createPlanSession,
  type WizardSessionStore
} from "./wizards"

export interface CallbackDeps {
  bot: Bot
  botToken: string
  db: PharkDatabase
  webUrl: string
  mediaStorageDir: string
  sessions: WizardSessionStore
}

export async function sendReviewList(
  ctx: Context,
  db: PharkDatabase,
  userId: string
): Promise<void> {
  const todayKey = getCurrentPeriodKey("daily")
  const pending = await db
    .select()
    .from(tradingPlans)
    .where(and(eq(tradingPlans.userId, userId), eq(tradingPlans.reviewOutcome, "pending")))
    .orderBy(desc(tradingPlans.periodKey), desc(tradingPlans.updatedAt))
    .limit(8)

  if (pending.length === 0) {
    await ctx.reply(
      "✅ Semua Trading Plan kamu sudah di-review! Buat plan baru dengan /plan.",
      { parse_mode: "HTML" }
    )
    return
  }

  const kb = new InlineKeyboard()
  const lines = [
    `📝 <b>After-Day Review</b> (Hari ini: <code>${todayKey}</code>)`,
    "Pilih hasil evaluasi untuk plan berikut:",
    ""
  ]
  pending.forEach((p, idx) => {
    const num = idx + 1
    lines.push(
      `<b>#${num}</b> · ${p.periodType.toUpperCase()} <code>${p.periodKey}</code> · <b>${escapeHtml(p.symbol)}</b> (${p.bias.toUpperCase()})`
    )
    kb.text(`✅ #${num} Valid`, `rev:valid:${p.id}`)
      .text(`❌ #${num} Invalid`, `rev:invalidated:${p.id}`)
      .text(`🧘 #${num} No Trade`, `rev:no_trade:${p.id}`)
      .row()
  })

  await ctx.reply(lines.join("\n"), { parse_mode: "HTML", reply_markup: kb })
}

async function finalizeJournalSession(
  ctx: Context,
  deps: CallbackDeps,
  session: JournalWizardSession,
  tgUserId: number
): Promise<void> {
  if (session.submitting) return
  session.submitting = true

  const now = new Date()
  const matchedPlanId = await findMatchingDailyPlanId(deps.db, session.userId, session.symbol)
  const setupTags = session.session ? [session.session] : []
  const tradeId = crypto.randomUUID()

  const [created] = await deps.db
    .insert(tradeJournals)
    .values({
      id: tradeId,
      userId: session.userId,
      assetClass: session.assetClass,
      symbol: session.symbol,
      direction: session.direction,
      entryPrice: 0,
      rMultiple: session.rMultiple,
      netPnl: session.netPnl,
      currency: "USD",
      openedAt: now,
      closedAt: session.outcome === "OPEN" ? null : now,
      setupTags,
      notes: session.confluence || null,
      metadata: {
        market: "futures",
        confluence: session.confluence || undefined,
        dailyPlanId: matchedPlanId ?? undefined,
        planAdherence: matchedPlanId ? "aligned" : "no_plan"
      },
      reviewStatus: "private"
    })
    .returning()

  let hasScreenshot = false
  if (session.photoFileId) {
    const saved = await downloadAndSaveTelegramPhoto(
      deps.bot,
      deps.botToken,
      session.photoFileId,
      deps.mediaStorageDir
    )
    if (saved) {
      await deps.db.insert(tradeJournalCharts).values({
        id: crypto.randomUUID(),
        journalId: tradeId,
        timeframe: "M15",
        phase: "ltf",
        imageUrl: saved.imageUrl,
        thumbUrl: saved.thumbUrl,
        width: saved.width,
        height: saved.height,
        sizeBytes: saved.sizeBytes,
        caption: session.session ? `${session.session} entry` : "Telegram chart",
        sortOrder: 0
      })
      hasScreenshot = true
    }
  }

  deps.sessions.delete(tgUserId)

  const [gam, allUserTrades] = await Promise.all([
    syncUserGamificationFromBot(deps.db, session.userId),
    deps.db.select().from(tradeJournals).where(eq(tradeJournals.userId, session.userId))
  ])
  const consecutiveLosses = countConsecutiveLossesToday(allUserTrades)

  const text = formatTradeConfirmation({
    trade: created,
    hasScreenshot,
    linkedPlan: Boolean(matchedPlanId),
    gamification: gam,
    consecutiveLossesToday: consecutiveLosses,
    webUrl: deps.webUrl
  })
  await ctx.reply(text, { parse_mode: "HTML", link_preview_options: { is_disabled: true } })
}

async function finalizePlanSession(
  ctx: Context,
  deps: CallbackDeps,
  session: PlanWizardSession,
  tgUserId: number
): Promise<void> {
  if (session.submitting) return
  session.submitting = true

  const periodKey = getCurrentPeriodKey(session.periodType)
  const charts = []
  if (session.photoFileId) {
    const saved = await downloadAndSaveTelegramPhoto(
      deps.bot,
      deps.botToken,
      session.photoFileId,
      deps.mediaStorageDir
    )
    if (saved) {
      charts.push({
        imageUrl: saved.imageUrl,
        thumbUrl: saved.thumbUrl,
        timeframe: "HTF",
        caption: `${session.symbol} ${session.periodType} plan`,
        width: saved.width,
        height: saved.height
      })
    }
  }

  const planId = crypto.randomUUID()
  await deps.db.insert(tradingPlans).values({
    id: planId,
    userId: session.userId,
    periodType: session.periodType,
    periodKey,
    assetClass: session.assetClass,
    symbol: session.symbol,
    bias: session.bias,
    narrative: session.narrative,
    keyLevels: session.keyLevels || null,
    invalidation: session.invalidation || null,
    charts,
    version: 1,
    reviewOutcome: "pending"
  })

  deps.sessions.delete(tgUserId)
  const gam = await syncUserGamificationFromBot(deps.db, session.userId)
  const extra = gam
    ? `\n\n⚡ <b>${gam.summary.phiPoints.toLocaleString("en-US")} ΦP</b> · 🔥 Streak: <b>${gam.summary.dailyStreak.current} hari</b>`
    : ""

  await ctx.reply(
    [
      "✅ <b>Trading Plan tersimpan!</b>",
      "",
      `Periode: <b>${session.periodType.toUpperCase()}</b> (<code>${periodKey}</code>)`,
      `Symbol: <b>${escapeHtml(session.symbol)}</b> · Bias: <b>${session.bias.toUpperCase()}</b>`,
      charts.length > 0 ? "🖼 Chart analisa tersimpan &amp; sinkron ke web" : null,
      extra,
      "",
      `<a href="${deps.webUrl}/app/plans">Buka Plans di ΦARK Web</a>`
    ]
      .filter((x): x is string => x !== null && x !== "")
      .join("\n"),
    { parse_mode: "HTML", link_preview_options: { is_disabled: true } }
  )
}

async function finalizeReviewSession(
  ctx: Context,
  deps: CallbackDeps,
  session: ReviewWizardSession,
  tgUserId: number
): Promise<void> {
  if (session.submitting) return
  session.submitting = true

  const afterCharts = []
  if (session.photoFileId) {
    const saved = await downloadAndSaveTelegramPhoto(
      deps.bot,
      deps.botToken,
      session.photoFileId,
      deps.mediaStorageDir
    )
    if (saved) {
      afterCharts.push({
        imageUrl: saved.imageUrl,
        thumbUrl: saved.thumbUrl,
        timeframe: "AFTER",
        caption: `${session.symbol} after-day review`,
        width: saved.width,
        height: saved.height
      })
    }
  }

  await deps.db
    .update(tradingPlans)
    .set({
      reviewOutcome: session.outcome,
      reviewNotes: session.notes || null,
      afterCharts,
      reviewedAt: new Date(),
      updatedAt: new Date()
    })
    .where(and(eq(tradingPlans.id, session.planId), eq(tradingPlans.userId, session.userId)))

  deps.sessions.delete(tgUserId)
  const gam = await syncUserGamificationFromBot(deps.db, session.userId)
  const label =
    session.outcome === "valid"
      ? "✅ VALID"
      : session.outcome === "invalidated"
        ? "❌ INVALIDATED"
        : "🧘 NO TRADE (Disciplined Pass)"

  await ctx.reply(
    [
      `📝 <b>After-Day Review Selesai — ${escapeHtml(session.symbol)}</b>`,
      `Hasil: <b>${label}</b>`,
      session.notes ? `Catatan: ${escapeHtml(session.notes)}` : null,
      afterCharts.length > 0 ? "🖼 Chart after-market tersimpan" : null,
      gam
        ? `\n⚡ <b>${gam.summary.phiPoints.toLocaleString("en-US")} ΦP</b> · 🔥 Daily Streak: <b>${gam.summary.dailyStreak.current} hari</b>`
        : null
    ]
      .filter((x): x is string => Boolean(x))
      .join("\n"),
    { parse_mode: "HTML" }
  )
}

export async function handleActiveSessionMessage(
  ctx: Context,
  deps: CallbackDeps,
  session: ActiveSession
): Promise<void> {
  const tgUserId = ctx.from?.id
  if (!tgUserId) return
  const rawText = (ctx.message?.text ?? ctx.message?.caption ?? "").trim()
  const photos = ctx.message?.photo ?? []
  const doc = ctx.message?.document
  const imageFileId =
    photos.length > 0
      ? photos[photos.length - 1].file_id
      : doc && doc.mime_type?.startsWith("image/")
        ? doc.file_id
        : null

  if (session.kind === "edit_trade") {
    if (!rawText) return
    await handleEditTradeText(ctx, deps, session, rawText, tgUserId)
    return
  }

  if (session.kind === "journal") {
    if (session.step === "symbol") {
      if (!rawText) return
      session.symbol = normalizeSymbol(rawText)
      session.step = "direction"
    } else if (session.step === "rr") {
      const val = Number(rawText.replace(",", "."))
      if (Number.isNaN(val)) {
        await ctx.reply("❌ Masukkan angka RR yang valid (contoh: <code>2</code> atau <code>1.5</code>).", {
          parse_mode: "HTML"
        })
        return
      }
      session.rMultiple = session.outcome === "LOSS" ? -Math.abs(val) : Math.abs(val)
      session.step = "pnl"
    } else if (session.step === "pnl") {
      if (rawText.toLowerCase() !== "skip") {
        const cleaned = rawText.replace(/[$,\s]/g, "")
        const val = Number(cleaned)
        if (Number.isNaN(val)) {
          await ctx.reply("❌ Masukkan angka PnL yang valid (contoh: <code>450</code>) atau tekan Skip.", {
            parse_mode: "HTML"
          })
          return
        }
        session.netPnl = val
      }
      session.step = "session"
    } else if (session.step === "confluence") {
      if (rawText.toLowerCase() !== "skip") {
        session.confluence = truncateText(rawText, 1500)
      }
      session.step = "screenshot"
    } else if (session.step === "screenshot") {
      if (imageFileId) {
        session.photoFileId = imageFileId
        session.step = "confirm"
      } else if (rawText.toLowerCase() === "skip") {
        session.step = "confirm"
      } else {
        await ctx.reply("🖼 Kirim foto/gambar screenshot chart, atau tekan tombol <b>Skip Screenshot</b>.", {
          parse_mode: "HTML"
        })
        return
      }
    } else {
      return
    }
    deps.sessions.set(tgUserId, session)
    const prompt = buildJournalPrompt(session)
    await ctx.reply(prompt.text, { parse_mode: "HTML", reply_markup: prompt.keyboard })
    return
  }

  if (session.kind === "plan") {
    if (session.step === "symbol") {
      if (!rawText) return
      session.symbol = normalizeSymbol(rawText)
      session.step = "bias"
    } else if (session.step === "narrative") {
      if (!rawText) return
      session.narrative = truncateText(rawText, 2000)
      session.step = "levels"
    } else if (session.step === "levels") {
      if (rawText.toLowerCase() !== "skip") {
        const parts = rawText.split("|").map((p) => p.trim())
        session.keyLevels = truncateText(parts[0] ?? "", 500)
        session.invalidation = truncateText(parts[1] ?? "", 500)
      }
      session.step = "screenshot"
    } else if (session.step === "screenshot") {
      if (imageFileId) {
        session.photoFileId = imageFileId
        session.step = "confirm"
      } else if (rawText.toLowerCase() === "skip") {
        session.step = "confirm"
      } else {
        await ctx.reply("🖼 Kirim foto/file chart analisa (Before), atau tekan tombol <b>Skip Chart</b>.", {
          parse_mode: "HTML"
        })
        return
      }
    } else {
      return
    }
    deps.sessions.set(tgUserId, session)
    const prompt = buildPlanPrompt(session)
    await ctx.reply(prompt.text, { parse_mode: "HTML", reply_markup: prompt.keyboard })
    return
  }

  if (session.kind === "review") {
    if (session.step === "notes") {
      if (rawText.toLowerCase() !== "skip") {
        session.notes = truncateText(rawText, 1500)
      }
      session.step = "screenshot"
      deps.sessions.set(tgUserId, session)
      const prompt = buildReviewPrompt(session)
      await ctx.reply(prompt.text, { parse_mode: "HTML", reply_markup: prompt.keyboard })
    } else if (session.step === "screenshot") {
      if (imageFileId) {
        session.photoFileId = imageFileId
      }
      await finalizeReviewSession(ctx, deps, session, tgUserId)
    }
  }
}

async function handleEditTradeText(
  ctx: Context,
  deps: CallbackDeps,
  session: EditTradeSession,
  rawText: string,
  tgUserId: number
): Promise<void> {
  const [trade] = await deps.db
    .select()
    .from(tradeJournals)
    .where(and(eq(tradeJournals.id, session.tradeId), eq(tradeJournals.userId, session.userId)))
    .limit(1)
  if (!trade) {
    deps.sessions.delete(tgUserId)
    await ctx.reply("❌ Trade tidak ditemukan.")
    return
  }

  const updatePatch: Partial<typeof tradeJournals.$inferInsert> = { updatedAt: new Date() }
  if (session.field === "symbol") {
    const sym = normalizeSymbol(rawText)
    updatePatch.symbol = sym
    updatePatch.assetClass = detectAssetClass(sym)
  } else if (session.field === "rr") {
    const val = Number(rawText.replace(",", "."))
    if (Number.isNaN(val)) {
      await ctx.reply("❌ Masukkan angka RR yang valid (contoh: <code>2</code>, <code>1.5</code>).", {
        parse_mode: "HTML"
      })
      return
    }
    updatePatch.rMultiple =
      session.pendingOutcome === "LOSS" ? -Math.abs(val) : Math.abs(val)
    updatePatch.closedAt = trade.closedAt ?? new Date()
  } else if (session.field === "pnl") {
    const val = Number(rawText.replace(/[$,\s]/g, ""))
    if (Number.isNaN(val)) {
      await ctx.reply("❌ Masukkan angka PnL yang valid (contoh: <code>450</code> atau <code>-120</code>).", {
        parse_mode: "HTML"
      })
      return
    }
    updatePatch.netPnl = val
    updatePatch.closedAt = trade.closedAt ?? new Date()
  } else if (session.field === "confluence") {
    const cleaned = truncateText(rawText, 1500)
    updatePatch.notes = cleaned
    updatePatch.metadata = {
      ...(trade.metadata ?? { market: "futures" }),
      confluence: cleaned
    }
  }

  const [updated] = await deps.db
    .update(tradeJournals)
    .set(updatePatch)
    .where(eq(tradeJournals.id, trade.id))
    .returning()

  deps.sessions.delete(tgUserId)
  const [gam, allTrades] = await Promise.all([
    syncUserGamificationFromBot(deps.db, session.userId),
    deps.db.select().from(tradeJournals).where(eq(tradeJournals.userId, session.userId))
  ])
  const losses = countConsecutiveLossesToday(allTrades)

  const msg = formatTradeConfirmation({
    trade: updated,
    gamification: gam,
    consecutiveLossesToday: losses,
    webUrl: deps.webUrl
  }).replace("Trade berhasil dicatat!", "Trade berhasil diperbarui!")
  await ctx.reply(msg, { parse_mode: "HTML", link_preview_options: { is_disabled: true } })
}

export async function handleCallbackQuery(ctx: Context, deps: CallbackDeps): Promise<void> {
  const data = ctx.callbackQuery?.data
  const tgUserId = ctx.from?.id
  if (!data || !tgUserId) return

  await ctx.answerCallbackQuery().catch(() => undefined)
  const member = await resolveTelegramMember(deps.db, String(tgUserId))
  if (!member) {
    await ctx.reply("Akun belum terhubung. Gunakan /verify <KODE> terlebih dahulu.")
    return
  }

  if (data.startsWith("lb:")) {
    const [, periodRaw, catRaw] = data.split(":")
    const period: LeaderboardPeriod = periodRaw === "all" ? "all" : "month"
    const category: LeaderboardCategory =
      catRaw === "accuracy" || catRaw === "rr" || catRaw === "streak" ? catRaw : "phi"
    const rows = await buildLeaderboardRows(deps.db, period, category)
    const view = formatLeaderboardView(rows, period, category)
    await ctx.editMessageText(view.text, { parse_mode: "HTML", reply_markup: view.keyboard }).catch(() => undefined)
    return
  }

  if (data.startsWith("ch:join:")) {
    const challengeId = data.slice("ch:join:".length)
    await deps.db
      .insert(weeklyChallengeParticipants)
      .values({ challengeId, userId: member.user.id })
      .onConflictDoNothing()
    await ctx.reply("✅ Kamu resmi bergabung ke Weekly Challenge ini! Gunakan /challenge untuk cek progress.")
    return
  }

  if (data === "plan:new") {
    const sess = createPlanSession(
      member.user.id,
      ctx.chat?.id ?? tgUserId,
      ctx.callbackQuery?.message?.message_thread_id
    )
    deps.sessions.set(tgUserId, sess)
    const prompt = buildPlanPrompt(sess)
    await ctx.reply(prompt.text, { parse_mode: "HTML", reply_markup: prompt.keyboard })
    return
  }

  if (data === "plan:review_list") {
    await sendReviewList(ctx, deps.db, member.user.id)
    return
  }

  if (data.startsWith("rev:")) {
    const [, outcomeRaw, planId] = data.split(":")
    const outcome = outcomeRaw as PlanReviewOutcome
    const [plan] = await deps.db
      .select()
      .from(tradingPlans)
      .where(and(eq(tradingPlans.id, planId), eq(tradingPlans.userId, member.user.id)))
      .limit(1)
    if (!plan) {
      await ctx.reply("❌ Plan tidak ditemukan.")
      return
    }
    const sess: ReviewWizardSession = {
      kind: "review",
      step: "notes",
      userId: member.user.id,
      chatId: ctx.chat?.id ?? tgUserId,
      threadId: ctx.callbackQuery?.message?.message_thread_id,
      planId: plan.id,
      symbol: plan.symbol,
      outcome,
      notes: "",
      photoFileId: null,
      submitting: false,
      expiresAt: Date.now() + 15 * 60 * 1000
    }
    deps.sessions.set(tgUserId, sess)
    const prompt = buildReviewPrompt(sess)
    await ctx.reply(prompt.text, { parse_mode: "HTML", reply_markup: prompt.keyboard })
    return
  }

  if (data.startsWith("rw:")) {
    const sess = deps.sessions.get(tgUserId)
    if (!sess || sess.kind !== "review") return
    if (data === "rw:notes:skip") {
      sess.step = "screenshot"
      deps.sessions.set(tgUserId, sess)
      const prompt = buildReviewPrompt(sess)
      await ctx.editMessageText(prompt.text, { parse_mode: "HTML", reply_markup: prompt.keyboard }).catch(() => undefined)
      return
    }
    if (data === "rw:photo:skip") {
      await finalizeReviewSession(ctx, deps, sess, tgUserId)
      return
    }
  }

  if (data.startsWith("jw:")) {
    if (data === "jw:cancel" || data === "jw:confirm:no") {
      deps.sessions.delete(tgUserId)
      await ctx.editMessageText("❌ Flow jurnal dibatalkan.").catch(() => undefined)
      return
    }
    const sess = deps.sessions.get(tgUserId)
    if (!sess || sess.kind !== "journal") return

    if (data === "jw:confirm:yes") {
      await ctx.editMessageText("⏳ Menyimpan trade ke ΦARK...").catch(() => undefined)
      await finalizeJournalSession(ctx, deps, sess, tgUserId)
      return
    }
    if (data.startsWith("jw:asset:")) {
      sess.assetClass = data.slice("jw:asset:".length) as AssetClass
      sess.step = "symbol"
    } else if (data.startsWith("jw:dir:")) {
      sess.direction = data.slice("jw:dir:".length) as TradeDirection
      sess.step = "status"
    } else if (data.startsWith("jw:status:")) {
      const outcome = data.slice("jw:status:".length) as TradeOutcomeChoice
      sess.outcome = outcome
      if (outcome === "WIN" || outcome === "LOSS") {
        sess.step = "rr"
      } else if (outcome === "BE") {
        sess.rMultiple = 0
        sess.step = "pnl"
      } else {
        sess.rMultiple = null
        sess.netPnl = null
        sess.step = "session"
      }
    } else if (data === "jw:pnl:skip") {
      sess.step = "session"
    } else if (data.startsWith("jw:sess:")) {
      const val = data.slice("jw:sess:".length)
      sess.session = val === "skip" ? "" : val
      sess.step = "confluence"
    } else if (data === "jw:conf:skip") {
      sess.step = "screenshot"
    } else if (data === "jw:photo:skip") {
      sess.step = "confirm"
    }

    deps.sessions.set(tgUserId, sess)
    const prompt = buildJournalPrompt(sess)
    await ctx.editMessageText(prompt.text, { parse_mode: "HTML", reply_markup: prompt.keyboard }).catch(async () => {
      await ctx.reply(prompt.text, { parse_mode: "HTML", reply_markup: prompt.keyboard })
    })
    return
  }

  if (data.startsWith("pw:")) {
    if (data === "pw:cancel" || data === "pw:confirm:no") {
      deps.sessions.delete(tgUserId)
      await ctx.editMessageText("❌ Pembuatan Trading Plan dibatalkan.").catch(() => undefined)
      return
    }
    const sess = deps.sessions.get(tgUserId)
    if (!sess || sess.kind !== "plan") return

    if (data === "pw:confirm:yes") {
      await ctx.editMessageText("⏳ Menyimpan Trading Plan...").catch(() => undefined)
      await finalizePlanSession(ctx, deps, sess, tgUserId)
      return
    }
    if (data.startsWith("pw:period:")) {
      sess.periodType = data.slice("pw:period:".length) as PlanPeriodType
      sess.step = "asset"
    } else if (data.startsWith("pw:asset:")) {
      sess.assetClass = data.slice("pw:asset:".length) as AssetClass
      sess.step = "symbol"
    } else if (data.startsWith("pw:bias:")) {
      sess.bias = data.slice("pw:bias:".length) as PlanBias
      sess.step = "narrative"
    } else if (data === "pw:levels:skip") {
      sess.step = "screenshot"
    } else if (data === "pw:photo:skip") {
      sess.step = "confirm"
    }

    deps.sessions.set(tgUserId, sess)
    const prompt = buildPlanPrompt(sess)
    await ctx.editMessageText(prompt.text, { parse_mode: "HTML", reply_markup: prompt.keyboard }).catch(async () => {
      await ctx.reply(prompt.text, { parse_mode: "HTML", reply_markup: prompt.keyboard })
    })
    return
  }

  if (data.startsWith("open:")) {
    const [, action, tradeId] = data.split(":")
    const [trade] = await deps.db
      .select()
      .from(tradeJournals)
      .where(and(eq(tradeJournals.id, tradeId), eq(tradeJournals.userId, member.user.id)))
      .limit(1)
    if (!trade) {
      await ctx.reply("❌ Trade tidak ditemukan.")
      return
    }
    if (action === "be" || action === "open") {
      const [updated] = await deps.db
        .update(tradeJournals)
        .set({
          rMultiple: action === "be" ? 0 : null,
          netPnl: action === "open" ? null : trade.netPnl,
          closedAt: action === "be" ? new Date() : null,
          updatedAt: new Date()
        })
        .where(eq(tradeJournals.id, trade.id))
        .returning()
      const gam = await syncUserGamificationFromBot(deps.db, member.user.id)
      const msg = formatTradeConfirmation({
        trade: updated,
        gamification: gam,
        webUrl: deps.webUrl
      }).replace("Trade berhasil dicatat!", "Trade berhasil diperbarui!")
      await ctx.reply(msg, { parse_mode: "HTML", link_preview_options: { is_disabled: true } })
      return
    }
    if (action === "win" || action === "loss") {
      deps.sessions.set(tgUserId, {
        kind: "edit_trade",
        userId: member.user.id,
        chatId: ctx.chat?.id ?? tgUserId,
        threadId: ctx.callbackQuery?.message?.message_thread_id,
        tradeId: trade.id,
        symbol: trade.symbol,
        field: "rr",
        pendingOutcome: action === "win" ? "WIN" : "LOSS",
        expiresAt: Date.now() + 15 * 60 * 1000
      })
      await ctx.reply(
        `📊 Ketik jumlah R-Multiple untuk <b>${escapeHtml(trade.symbol)}</b> (${action.toUpperCase()}), contoh: <code>2</code> atau <code>1.5</code>:`,
        { parse_mode: "HTML" }
      )
      return
    }
  }

  if (data.startsWith("hist:")) {
    const [, action, target] = data.split(":")
    if (action === "page") {
      const page = Number(target) || 0
      const trades = await deps.db
        .select()
        .from(tradeJournals)
        .where(eq(tradeJournals.userId, member.user.id))
        .orderBy(desc(tradeJournals.openedAt))
      const view = formatHistoryPageView(trades, page, 5)
      await ctx.editMessageText(view.text, { parse_mode: "HTML", reply_markup: view.keyboard }).catch(() => undefined)
      return
    }
    if (action === "del") {
      const [deleted] = await deps.db
        .delete(tradeJournals)
        .where(and(eq(tradeJournals.id, target), eq(tradeJournals.userId, member.user.id)))
        .returning()
      if (!deleted) {
        await ctx.reply("❌ Trade tidak ditemukan atau sudah terhapus.")
        return
      }
      await syncUserGamificationFromBot(deps.db, member.user.id)
      await ctx.reply(
        `🗑 Trade <b>${escapeHtml(deleted.symbol)} ${deleted.direction.toUpperCase()}</b> berhasil dihapus.`,
        { parse_mode: "HTML" }
      )
      return
    }
    if (action === "edit") {
      const [trade] = await deps.db
        .select()
        .from(tradeJournals)
        .where(and(eq(tradeJournals.id, target), eq(tradeJournals.userId, member.user.id)))
        .limit(1)
      if (!trade) {
        await ctx.reply("❌ Trade tidak ditemukan.")
        return
      }
      const menu = formatEditTradeMenu(trade)
      await ctx.reply(menu.text, { parse_mode: "HTML", reply_markup: menu.keyboard })
      return
    }
  }

  if (data.startsWith("editf:")) {
    const [, field, tradeId] = data.split(":")
    const [trade] = await deps.db
      .select()
      .from(tradeJournals)
      .where(and(eq(tradeJournals.id, tradeId), eq(tradeJournals.userId, member.user.id)))
      .limit(1)
    if (!trade) {
      await ctx.reply("❌ Trade tidak ditemukan.")
      return
    }
    if (field === "symbol" || field === "pnl" || field === "conf") {
      deps.sessions.set(tgUserId, {
        kind: "edit_trade",
        userId: member.user.id,
        chatId: ctx.chat?.id ?? tgUserId,
        threadId: ctx.callbackQuery?.message?.message_thread_id,
        tradeId: trade.id,
        symbol: trade.symbol,
        field: field === "conf" ? "confluence" : field,
        expiresAt: Date.now() + 15 * 60 * 1000
      })
      const label =
        field === "symbol"
          ? "🔤 Ketik symbol/pair baru (contoh: <code>XAUUSD</code>):"
          : field === "pnl"
            ? "💵 Ketik Net PnL USD baru (contoh: <code>350</code> atau <code>-120</code>):"
            : "📝 Ketik confluence / catatan baru:"
      await ctx.reply(label, { parse_mode: "HTML" })
      return
    }
    if (field === "dir") {
      const kb = new InlineKeyboard()
        .text("🟢 LONG", `editv:dir:long:${trade.id}`)
        .text("🔴 SHORT", `editv:dir:short:${trade.id}`)
      await ctx.reply("↕️ Pilih direction baru:", { reply_markup: kb })
      return
    }
    if (field === "status") {
      const kb = new InlineKeyboard()
        .text("✅ WIN", `open:win:${trade.id}`)
        .text("❌ LOSS", `open:loss:${trade.id}`)
        .row()
        .text("➖ BE", `open:be:${trade.id}`)
        .text("⏳ OPEN", `open:open:${trade.id}`)
      await ctx.reply("🎯 Pilih status baru:", { reply_markup: kb })
      return
    }
    if (field === "session") {
      const kb = new InlineKeyboard()
        .text("Asia", `editv:session:Asia:${trade.id}`)
        .text("London", `editv:session:London:${trade.id}`)
        .row()
        .text("NY AM", `editv:session:NY AM:${trade.id}`)
        .text("NY PM", `editv:session:NY PM:${trade.id}`)
      await ctx.reply("🕒 Pilih session baru:", { reply_markup: kb })
      return
    }
    if (field === "submit") {
      await deps.db
        .update(tradeJournals)
        .set({ reviewStatus: "submitted", submittedAt: new Date(), updatedAt: new Date() })
        .where(eq(tradeJournals.id, trade.id))
      await syncUserGamificationFromBot(deps.db, member.user.id)
      await ctx.reply(
        `📤 Trade <b>${escapeHtml(trade.symbol)}</b> berhasil dikirim ke antrian Review Mentor!`,
        { parse_mode: "HTML" }
      )
      return
    }
  }

  if (data.startsWith("editv:")) {
    const [, field, val, tradeId] = data.split(":")
    const [trade] = await deps.db
      .select()
      .from(tradeJournals)
      .where(and(eq(tradeJournals.id, tradeId), eq(tradeJournals.userId, member.user.id)))
      .limit(1)
    if (!trade) {
      await ctx.reply("❌ Trade tidak ditemukan.")
      return
    }
    const patch: Partial<typeof tradeJournals.$inferInsert> = { updatedAt: new Date() }
    if (field === "dir") {
      patch.direction = val as TradeDirection
    } else if (field === "session") {
      const nonSession = trade.setupTags.filter(
        (t) => !["asia", "london", "ny am", "ny pm"].includes(t.toLowerCase())
      )
      patch.setupTags = [val, ...nonSession]
    }
    await deps.db.update(tradeJournals).set(patch).where(eq(tradeJournals.id, trade.id))
    await ctx.reply(`✅ Trade <b>${escapeHtml(trade.symbol)}</b> diperbarui.`, { parse_mode: "HTML" })
    return
  }

  if (data.startsWith("sched:")) {
    if (!member.isAdmin) {
      await ctx.reply("🔒 Hanya Admin ΦARK yang dapat mengubah pengaturan scheduler.")
      return
    }
    const parts = data.split(":")
    const action = parts[1]
    const arg = parts[2]
    const current = await getSchedulerSettings(deps.db)

    if (action === "toggle") {
      const patch: Record<string, unknown> = { updatedBy: member.user.id }
      if (arg === "weeklyReportEnabled") patch.weeklyReportEnabled = !current.weeklyReportEnabled
      if (arg === "challengeAnnounceEnabled") {
        patch.challengeAnnounceEnabled = !current.challengeAnnounceEnabled
      }
      if (arg === "newsAlertEnabled") patch.newsAlertEnabled = !current.newsAlertEnabled
      if (arg === "dailyReminderEnabled") patch.dailyReminderEnabled = !current.dailyReminderEnabled
      const next = await updateSchedulerSettings(deps.db, patch)
      const allRoles = await deps.db.select().from(roles)
      const fallbackChats = Array.from(
        new Set(allRoles.map((r) => r.broadcastTelegramChatId).filter(Boolean) as string[])
      )
      const panel = formatSchedulerPanel(next, fallbackChats)
      await ctx
        .editMessageText(panel.text, { parse_mode: "HTML", reply_markup: panel.keyboard })
        .catch(() => undefined)
      return
    }

    if (action === "newsmin") {
      const mins = Math.max(5, Math.min(180, Number(arg) || 30))
      const next = await updateSchedulerSettings(deps.db, {
        newsAlertMinutesBefore: mins,
        updatedBy: member.user.id
      })
      const allRoles = await deps.db.select().from(roles)
      const fallbackChats = Array.from(
        new Set(allRoles.map((r) => r.broadcastTelegramChatId).filter(Boolean) as string[])
      )
      const panel = formatSchedulerPanel(next, fallbackChats)
      await ctx
        .editMessageText(panel.text, { parse_mode: "HTML", reply_markup: panel.keyboard })
        .catch(() => undefined)
      return
    }

    if (action === "target" && arg === "here") {
      const chatId = String(ctx.chat?.id ?? "")
      const threadId = ctx.callbackQuery?.message?.message_thread_id ?? null
      const next = await updateSchedulerSettings(deps.db, {
        targetChatId: chatId,
        targetThreadId: threadId,
        updatedBy: member.user.id
      })
      const allRoles = await deps.db.select().from(roles)
      const fallbackChats = Array.from(
        new Set(allRoles.map((r) => r.broadcastTelegramChatId).filter(Boolean) as string[])
      )
      const panel = formatSchedulerPanel(next, fallbackChats)
      await ctx
        .editMessageText(panel.text, { parse_mode: "HTML", reply_markup: panel.keyboard })
        .catch(() => undefined)
      return
    }

    if (action === "test") {
      const targets = await resolveBroadcastTargetChats(deps.db, current)
      const sendTargets =
        targets.length > 0
          ? targets
          : [{ chatId: String(ctx.chat?.id ?? tgUserId), threadId: ctx.callbackQuery?.message?.message_thread_id }]

      let html = ""
      if (arg === "report") {
        const report = await getWeeklyCommunityReport(deps.db)
        html = formatWeeklyReportMessage(report)
      } else if (arg === "challenge") {
        html = await buildChallengeAnnouncementHtml(deps.db)
      } else if (arg === "news") {
        html = await buildUpcomingNewsAlertPreview(
          current.newsAlertCurrencies,
          current.newsAlertMinutesBefore
        )
      }
      for (const t of sendTargets) {
        await deps.bot.api
          .sendMessage(t.chatId, html, {
            parse_mode: "HTML",
            message_thread_id: t.threadId
          })
          .catch(() => undefined)
      }
      await ctx.reply(`✅ Test <b>${arg}</b> berhasil dikirim ke ${sendTargets.length} target chat.`, {
        parse_mode: "HTML"
      })
    }
  }
}
