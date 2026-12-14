import { InlineKeyboard } from "grammy"
import type { tradeJournals, tradingPlans } from "@phark/db"
import {
  formatMinutesDuration,
  type GamificationSummary,
  type JournalAnalyticsSummary,
  type KillzoneSnapshot,
  type NormalizedEconomicEvent
} from "@phark/shared"
import type {
  LeaderboardCategory,
  LeaderboardPeriod,
  LeaderboardRowItem,
  WeeklyCommunitySummary
} from "./services"
import type { SchedulerSettingsRecord } from "./types"
import {
  computeMaxDrawdownR,
  escapeHtml,
  formatAssetShort,
  formatPnl,
  formatR,
  formatWibDate,
  formatWibDateTime,
  formatWibTime,
  getDayNameId,
  renderProgressBar,
  renderSparkline
} from "./utils"

export function formatTradeOutcomeBadge(t: {
  rMultiple: number | null
  netPnl: number | null
}): { status: string; label: string } {
  if (t.rMultiple === null && t.netPnl === null) {
    return { status: "OPEN", label: "⏳ OPEN" }
  }
  const score = t.rMultiple !== null ? t.rMultiple : (t.netPnl ?? 0)
  if (score > 0) {
    return {
      status: "WIN",
      label: `✅ WIN${t.rMultiple !== null ? ` (${formatR(t.rMultiple)})` : ""}`
    }
  }
  if (score < 0) {
    return {
      status: "LOSS",
      label: `❌ LOSS${t.rMultiple !== null ? ` (${formatR(t.rMultiple)})` : ""}`
    }
  }
  return { status: "BE", label: "➖ BE (0R)" }
}

export function formatTradeConfirmation(params: {
  trade: typeof tradeJournals.$inferSelect
  hasScreenshot?: boolean
  linkedPlan?: boolean
  gamification?: { summary: GamificationSummary; rankedUp: boolean; newBadges: string[] } | null
  consecutiveLossesToday?: number
  webUrl: string
}): string {
  const { trade, hasScreenshot, linkedPlan, gamification, consecutiveLossesToday, webUrl } = params
  const outcome = formatTradeOutcomeBadge(trade)
  const dirLabel = trade.direction === "long" ? "🟢 LONG" : "🔴 SHORT"
  const lines: string[] = [
    "✅ <b>Trade berhasil dicatat!</b>",
    "",
    `Symbol: <b>${escapeHtml(trade.symbol)}</b> (${formatAssetShort(trade.assetClass)})`,
    `Direction: <b>${dirLabel}</b>`,
    `Status: <b>${outcome.label}</b>`
  ]

  if (trade.netPnl !== null) {
    lines.push(`Net PnL: <b>${formatPnl(trade.netPnl)}</b>`)
  }
  if (trade.setupTags.length > 0) {
    lines.push(`Tags/Session: <code>${escapeHtml(trade.setupTags.join(", "))}</code>`)
  }
  if (trade.metadata?.confluence) {
    lines.push(`Confluence: ${escapeHtml(trade.metadata.confluence)}`)
  }
  if (linkedPlan) {
    lines.push("📋 Auto-linked ke Daily Plan hari ini")
  }
  if (hasScreenshot) {
    lines.push("🖼 Screenshot chart tersimpan &amp; sinkron ke web")
  }

  if (gamification) {
    const { summary, rankedUp, newBadges } = gamification
    lines.push(
      "",
      `⚡ <b>${summary.phiPoints.toLocaleString("en-US")} ΦP</b> · Rank ${summary.rank.roman} (${summary.rank.name})`,
      `🔥 Daily Streak: <b>${summary.dailyStreak.current} hari</b>`
    )
    if (rankedUp) {
      lines.push("", `🎉 <b>RANK UP!</b> Kamu naik ke <b>Rank ${summary.rank.roman} · ${summary.rank.name}</b>.`)
    }
    if (newBadges.length > 0) {
      lines.push("", `🏅 <b>Badge Baru:</b> ${escapeHtml(newBadges.join(", "))}`)
    }
  }

  if (consecutiveLossesToday && consecutiveLossesToday >= 3) {
    lines.push(
      "",
      `⚠️ <b>Cooldown Warning:</b> Kamu mengalami <b>${consecutiveLossesToday}x LOSS berturut-turut</b> hari ini. Istirahat sejenak, evaluasi plan &amp; hindari <i>revenge trading</i>.`
    )
  }

  lines.push("", `<a href="${escapeHtml(webUrl)}/app/journal/${escapeHtml(trade.id)}">Buka di ΦARK Desk</a>`)
  return lines.join("\n")
}

export function formatStatsMessage(params: {
  handle: string
  scopeLabel: string
  analytics: JournalAnalyticsSummary
  trades: (typeof tradeJournals.$inferSelect)[]
}): string {
  const { handle, scopeLabel, analytics, trades } = params
  const openCount = analytics.totalTrades - analytics.closedTrades
  const cumR = analytics.equityCurve.map((p) => p.cumulativeR)
  const maxDdR = computeMaxDrawdownR(cumR)
  const spark = renderSparkline(cumR)

  let bestR: number | null = null
  let worstR: number | null = null
  const bySymbol = new Map<string, { total: number; wins: number; closed: number; totalR: number }>()

  for (const t of trades) {
    if (t.rMultiple !== null) {
      bestR = bestR === null ? t.rMultiple : Math.max(bestR, t.rMultiple)
      worstR = worstR === null ? t.rMultiple : Math.min(worstR, t.rMultiple)
    }
    const sym = bySymbol.get(t.symbol) ?? { total: 0, wins: 0, closed: 0, totalR: 0 }
    sym.total += 1
    if (t.rMultiple !== null || t.netPnl !== null) {
      sym.closed += 1
      if ((t.rMultiple ?? t.netPnl ?? 0) > 0) sym.wins += 1
    }
    sym.totalR += t.rMultiple ?? 0
    bySymbol.set(t.symbol, sym)
  }

  const lines: string[] = [
    `📊 <b>Stats · @${escapeHtml(handle)}</b> (${escapeHtml(scopeLabel)})`,
    "",
    `Total Trades: <b>${analytics.totalTrades}</b>${openCount > 0 ? ` (${openCount} open)` : ""}`,
    `Win / Loss / BE: <b>${analytics.wins}</b> / ${analytics.losses} / ${analytics.breakeven}`,
    `Win Rate: <b>${analytics.winrate}%</b>`,
    `Total R: <b>${formatR(analytics.totalR)}</b> · Expectancy: <b>${formatR(analytics.expectancyR)}/trade</b>`
  ]

  if (analytics.netPnl !== 0) {
    lines.push(`Net PnL: <b>${formatPnl(analytics.netPnl)}</b>`)
  }
  if (analytics.profitFactor !== null && analytics.profitFactor > 0) {
    lines.push(`Profit Factor: <b>${analytics.profitFactor}</b>`)
  }
  if (bestR !== null && worstR !== null) {
    lines.push(`Best / Worst: <b>${formatR(bestR)}</b> | <b>${formatR(worstR)}</b>`)
  }
  if (maxDdR > 0) {
    lines.push(`Max Drawdown: <b>-${maxDdR}R</b>`)
  }
  if (spark) {
    lines.push("", `📈 <b>R-Curve:</b> ${spark}`)
  }

  const topPairs = Array.from(bySymbol.entries())
    .sort((a, b) => b[1].total - a[1].total)
    .slice(0, 5)
  if (topPairs.length > 0) {
    lines.push("", "<b>Top Pairs:</b>")
    for (const [sym, stat] of topPairs) {
      const wr = stat.closed > 0 ? ((stat.wins / stat.closed) * 100).toFixed(0) : "0"
      lines.push(`• <b>${escapeHtml(sym)}</b>: ${stat.total}x, ${wr}% WR, ${formatR(stat.totalR)}`)
    }
  }

  if (analytics.assetBreakdown.length > 1) {
    lines.push("", "<b>Per Asset:</b>")
    for (const row of analytics.assetBreakdown) {
      lines.push(
        `• ${formatAssetShort(row.assetClass)}: ${row.trades}x, ${row.winrate}% WR, ${formatR(row.totalR)}`
      )
    }
  }

  return lines.join("\n")
}

export function formatOpenTradesView(
  openTrades: (typeof tradeJournals.$inferSelect)[]
): { text: string; keyboard?: InlineKeyboard } {
  if (openTrades.length === 0) {
    return { text: "📭 Tidak ada trade yang berstatus <b>OPEN</b> saat ini." }
  }
  const kb = new InlineKeyboard()
  const lines = ["⏳ <b>Open Trades</b>", "Pilih tombol untuk menutup posisi:", ""]
  const slice = openTrades.slice(0, 8)
  slice.forEach((t, idx) => {
    const num = idx + 1
    const dir = t.direction === "long" ? "LONG" : "SHORT"
    lines.push(
      `<b>#${num}</b> · ${formatWibDate(t.openedAt)} · <b>${escapeHtml(t.symbol)}</b> (${dir})`
    )
    kb.text(`✅ #${num} WIN`, `open:win:${t.id}`)
      .text(`❌ #${num} LOSS`, `open:loss:${t.id}`)
      .text(`➖ #${num} BE`, `open:be:${t.id}`)
      .row()
  })
  return { text: lines.join("\n"), keyboard: kb }
}

export function formatHistoryPageView(
  trades: (typeof tradeJournals.$inferSelect)[],
  page: number,
  pageSize = 5,
  totalCount?: number
): { text: string; keyboard?: InlineKeyboard } {
  const total = totalCount ?? trades.length
  if (total === 0) {
    return { text: "📭 Belum ada riwayat trade. Mulai dengan /journal atau <code>#journal</code>." }
  }
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const safePage = Math.max(0, Math.min(totalPages - 1, page))
  const start = safePage * pageSize
  const slice = totalCount !== undefined ? trades : trades.slice(start, start + pageSize)

  const kb = new InlineKeyboard()
  const lines = [
    `📜 <b>Riwayat Trade</b> (Hal ${safePage + 1}/${totalPages} · Total ${total})`,
    ""
  ]

  slice.forEach((t, idx) => {
    const num = start + idx + 1
    const out = formatTradeOutcomeBadge(t)
    const revIcon =
      t.reviewStatus === "reviewed" ? " ⭐" : t.reviewStatus === "submitted" ? " 📤" : ""
    lines.push(
      `<b>#${num}</b> · ${formatWibDate(t.openedAt)} · <b>${escapeHtml(t.symbol)}</b> ${t.direction.toUpperCase()} · ${out.label}${revIcon}`
    )
    if (t.metadata?.confluence) {
      lines.push(`   <i>${escapeHtml(t.metadata.confluence.slice(0, 72))}</i>`)
    }
    kb.text(`✏️ Edit #${num}`, `hist:edit:${t.id}`).text(`🗑 Hapus #${num}`, `hist:del:${t.id}`).row()
  })

  if (totalPages > 1) {
    if (safePage > 0) kb.text("⬅️ Prev", `hist:page:${safePage - 1}`)
    if (safePage + 1 < totalPages) kb.text("Next ➡️", `hist:page:${safePage + 1}`)
    kb.row()
  }

  return { text: lines.join("\n"), keyboard: kb }
}

export function formatEditTradeMenu(
  trade: typeof tradeJournals.$inferSelect
): { text: string; keyboard: InlineKeyboard } {
  const out = formatTradeOutcomeBadge(trade)
  const lines = [
    "✏️ <b>Edit Trade</b>",
    "",
    `Symbol: <b>${escapeHtml(trade.symbol)}</b> (${formatAssetShort(trade.assetClass)})`,
    `Direction: <b>${trade.direction.toUpperCase()}</b>`,
    `Status: <b>${out.label}</b>`,
    `PnL: <b>${trade.netPnl !== null ? formatPnl(trade.netPnl) : "-"}</b>`,
    `Confluence: ${trade.metadata?.confluence ? escapeHtml(trade.metadata.confluence) : "-"}`,
    `Review: <code>${trade.reviewStatus}</code>`,
    "",
    "Pilih field yang ingin diubah:"
  ]

  const kb = new InlineKeyboard()
    .text("🔤 Symbol", `editf:symbol:${trade.id}`)
    .text("↕️ Direction", `editf:dir:${trade.id}`)
    .row()
    .text("🎯 Status & RR", `editf:status:${trade.id}`)
    .text("💵 Net PnL", `editf:pnl:${trade.id}`)
    .row()
    .text("🕒 Session", `editf:session:${trade.id}`)
    .text("📝 Confluence", `editf:conf:${trade.id}`)
    .row()

  if (trade.reviewStatus === "private") {
    kb.text("📤 Submit Review Mentor", `editf:submit:${trade.id}`).row()
  }
  kb.text("🗑 Hapus Trade", `hist:del:${trade.id}`)

  return { text: lines.join("\n"), keyboard: kb }
}

export function formatProfileMessage(
  handle: string,
  roleNames: string,
  summary: GamificationSummary
): string {
  const bar = renderProgressBar(summary.progressPercent, 14)
  const nextLine = summary.nextRank
    ? `Next: <b>Rank ${summary.nextRank.roman} (${summary.nextRank.name})</b> · kurang ${summary.pointsToNextRank.toLocaleString("en-US")} ΦP`
    : "🏆 <b>MAX RANK TERCAPAI!</b>"

  return [
    `🏛 <b>ΦARK Profile · @${escapeHtml(handle)}</b>`,
    `Role: <code>${escapeHtml(roleNames)}</code>`,
    "",
    `Rank: <b>${summary.rank.roman} · ${summary.rank.name}</b>`,
    `Total ΦP: <b>${summary.phiPoints.toLocaleString("en-US")} ΦP</b> (Bulan ini: +${summary.monthlyPhiPoints.toLocaleString("en-US")})`,
    `<code>[${bar}]</code> ${summary.progressPercent}%`,
    nextLine,
    "",
    `🔥 Daily Discipline Streak: <b>${summary.dailyStreak.current} hari</b> (Terpanjang: ${summary.dailyStreak.longest})`,
    `📆 Weekly Streak: <b>${summary.weeklyStreak.current} minggu</b> (Terpanjang: ${summary.weeklyStreak.longest})`,
    "",
    `📊 Trades: <b>${summary.stats.totalTrades}</b> · Plans: <b>${summary.stats.totalPlans}</b>`,
    `🎯 Plan Accuracy: <b>${summary.stats.planAccuracyPct !== null ? `${summary.stats.planAccuracyPct}%` : "-"}</b> · No-Trade Days: <b>${summary.stats.noTradeDays}</b>`,
    `🏅 Medals: <b>${summary.stats.totalBadgeTiersUnlocked}/${summary.stats.maxTotalBadgeTiers}</b> tier terbuka`
  ].join("\n")
}

export function formatQuestsMessage(summary: GamificationSummary): string {
  const lines: string[] = ["🎯 <b>ΦARK Quests</b>", ""]

  lines.push("<b>Daily Quests:</b>")
  for (const q of summary.dailyQuests) {
    const icon = q.completed ? "✅" : "▫️"
    lines.push(
      `${icon} <b>${escapeHtml(q.titleId)}</b> (${q.progress}/${q.target}) · +${q.rewardPoints} ΦP`
    )
  }

  lines.push("", "<b>Weekly Quests:</b>")
  for (const q of summary.weeklyQuests) {
    const icon = q.completed ? "✅" : "▫️"
    lines.push(
      `${icon} <b>${escapeHtml(q.titleId)}</b> (${q.progress}/${q.target}) · +${q.rewardPoints} ΦP`
    )
  }

  lines.push("", "<b>Community Collective Quests:</b>")
  for (const q of summary.communityQuests) {
    const icon = q.completed ? "✅" : "🌐"
    const part = q.userParticipated ? " · Kamu aktif ✓" : " · Belum kontribusi"
    lines.push(
      `${icon} <b>${escapeHtml(q.titleId)}</b> (${q.progress}/${q.target}) · +${q.rewardPoints} ΦP${part}`
    )
  }

  return lines.join("\n")
}

export function formatBadgesMessage(summary: GamificationSummary): string {
  const tierCounts = [0, 0, 0, 0, 0]
  for (const b of summary.badges) {
    for (const t of b.tiers) {
      if (t.completed && t.level >= 1 && t.level <= 5) {
        tierCounts[t.level - 1] += 1
      }
    }
  }

  const lines: string[] = [
    "🏅 <b>ΦARK 80-Tier Medals</b>",
    `Terbuka: <b>${summary.stats.totalBadgeTiersUnlocked}/${summary.stats.maxTotalBadgeTiers}</b> tier (${summary.stats.unlockedBadges}/${summary.stats.totalBadges} medali)`,
    `🥉 Bronze: ${tierCounts[0]} · 🥈 Silver: ${tierCounts[1]} · 🥇 Gold: ${tierCounts[2]} · 🖤 Obsidian: ${tierCounts[3]} · 👑 Sovereign: ${tierCounts[4]}`,
    ""
  ]

  for (const b of summary.badges) {
    const tierBadge = b.isMaxed
      ? "👑 MAX"
      : b.currentTierRoman
        ? `Tier ${b.currentTierRoman} (${b.currentTierName})`
        : "🔒 Locked"
    lines.push(
      `• <b>${escapeHtml(b.titleId)}</b> · ${tierBadge} (${b.progress}/${b.target})`
    )
  }

  return lines.join("\n")
}

export function formatKillzoneMessage(snapshot: KillzoneSnapshot): string {
  const lines: string[] = [
    "🕐 <b>ΦARK Live Killzones &amp; Macros</b>",
    `WIB: <b>${snapshot.wibTimeLabel}</b> | NY (${snapshot.nyTzShort}): <b>${snapshot.nyTimeLabel}</b>`,
    `Sesi Aktif: <b>${snapshot.isWeekendClosed ? "Market Tutup (Weekend)" : escapeHtml(snapshot.activeSessionLabel)}</b>`,
    ""
  ]

  if (snapshot.activeEvents.length > 0) {
    lines.push("🟢 <b>Sedang Berlangsung:</b>")
    for (const ev of snapshot.activeEvents) {
      lines.push(
        `• <b>${escapeHtml(ev.title)}</b>\n  WIB ${ev.wibRangeLabel} · NY ${ev.nyRangeLabel} (sisa ${formatMinutesDuration(ev.minutesRemaining, "id")})`
      )
    }
    lines.push("")
  }

  if (snapshot.nextMacroOrSb) {
    const nxt = snapshot.nextMacroOrSb
    lines.push(
      "⏭ <b>Macro / Silver Bullet / Open Berikutnya:</b>",
      `• <b>${escapeHtml(nxt.title)}</b> dalam <b>${formatMinutesDuration(nxt.minutesUntilStart, "id")}</b>`,
      `  WIB ${nxt.wibRangeLabel} · NY ${nxt.nyRangeLabel}`,
      ""
    )
  }

  const upcomingList = snapshot.events
    .filter((e) => e.status === "upcoming")
    .sort((a, b) => a.minutesUntilStart - b.minutesUntilStart)
    .slice(0, 6)

  if (upcomingList.length > 0) {
    lines.push("📋 <b>Jadwal Terdekat:</b>")
    for (const ev of upcomingList) {
      lines.push(
        `• <code>${ev.wibRangeLabel}</code> WIB · ${escapeHtml(ev.title)} (dalam ${formatMinutesDuration(ev.minutesUntilStart, "id")})`
      )
    }
  }

  return lines.join("\n")
}

export function formatNewsMessage(params: {
  events: NormalizedEconomicEvent[]
  scopeLabel: string
  stale: boolean
}): string {
  const { events, scopeLabel, stale } = params
  const lines: string[] = [
    `📰 <b>Forex Factory News · ${escapeHtml(scopeLabel)}</b>`,
    ""
  ]

  if (events.length === 0) {
    lines.push("📭 Tidak ada berita ekonomi untuk filter ini.")
    return lines.join("\n")
  }

  const nowMs = Date.now()
  for (const ev of events.slice(0, 15)) {
    const icon =
      ev.impact === "High"
        ? "🔴"
        : ev.impact === "Medium"
          ? "🟠"
          : ev.impact === "Holiday"
            ? "⚪️"
            : "🟡"
    const evDate = new Date(ev.timestampMs)
    const timeStr = `${formatWibDate(evDate)} ${formatWibTime(evDate)}`
    const mins = Math.round((ev.timestampMs - nowMs) / 60_000)
    const countdown =
      mins > 0 && mins <= 720 ? ` <i>(dalam ${formatMinutesDuration(mins, "id")})</i>` : ""
    const fp = [
      ev.actual ? `Act: <b>${escapeHtml(ev.actual)}</b>` : null,
      ev.forecast ? `Fcst: ${escapeHtml(ev.forecast)}` : null,
      ev.previous ? `Prev: ${escapeHtml(ev.previous)}` : null
    ]
      .filter(Boolean)
      .join(" | ")
    lines.push(
      `${icon} <b>[${escapeHtml(ev.country)}]</b> ${escapeHtml(ev.title)}`,
      `   <code>${timeStr}</code>${countdown}${fp ? ` · ${fp}` : ""}`
    )
  }

  if (stale) {
    lines.push("", "<i>Menggunakan data cache terakhir.</i>")
  }
  return lines.join("\n")
}

export function formatLeaderboardView(
  rows: LeaderboardRowItem[],
  period: LeaderboardPeriod,
  category: LeaderboardCategory
): { text: string; keyboard: InlineKeyboard } {
  const periodLabel = period === "month" ? "Bulan Ini" : "All-Time"
  const catLabel =
    category === "phi"
      ? "Discipline ΦP"
      : category === "accuracy"
        ? "Plan Accuracy %"
        : category === "rr"
          ? "Total R"
          : "Daily Streak"

  const lines: string[] = [`🏆 <b>ΦARK Leaderboard</b>`, `${catLabel} · ${periodLabel}`, ""]
  const medals = ["🥇", "🥈", "🥉"]

  if (rows.length === 0) {
    lines.push("📭 Belum ada member di klasemen.")
  } else {
    rows.forEach((r, idx) => {
      const prefix = idx < 3 ? medals[idx] : `${idx + 1}.`
      let stat = `${r.phiPoints.toLocaleString("en-US")} ΦP`
      if (category === "accuracy") {
        stat = `${r.planAccuracyPct !== null ? `${r.planAccuracyPct}%` : "-"} (${r.phiPoints} ΦP)`
      } else if (category === "rr") {
        stat = `${formatR(r.totalR)} (${r.winrate}% WR · ${r.tradesCount}x)`
      } else if (category === "streak") {
        stat = `🔥 ${r.dailyStreak} hari (${r.phiPoints} ΦP)`
      }
      lines.push(
        `${prefix} <b>@${escapeHtml(r.handle)}</b> [${r.rankRoman}] · <b>${stat}</b>`
      )
    })
  }

  const kb = new InlineKeyboard()
    .text(period === "month" ? "• Bulan Ini" : "Bulan Ini", `lb:month:${category}`)
    .text(period === "all" ? "• All-Time" : "All-Time", `lb:all:${category}`)
    .row()
    .text(category === "phi" ? "• ΦP" : "ΦP", `lb:${period}:phi`)
    .text(category === "accuracy" ? "• Plan %" : "Plan %", `lb:${period}:accuracy`)
    .text(category === "rr" ? "• Total R" : "Total R", `lb:${period}:rr`)
    .text(category === "streak" ? "• Streak" : "Streak", `lb:${period}:streak`)

  return { text: lines.join("\n"), keyboard: kb }
}

export function formatWeeklyReportMessage(report: WeeklyCommunitySummary): string {
  const lines: string[] = [
    "📈 <b>ΦARK Weekly Community Report</b>",
    `📅 ${formatWibDate(report.weekStart)} - ${formatWibDate(new Date(report.weekEnd.getTime() - 1000))}`,
    "",
    `Active Traders: <b>${report.activeTraders}</b>`,
    `Total Trades: <b>${report.totalTrades}</b> (Closed: ${report.closedTrades})`,
    `Community Win Rate: <b>${report.communityWinrate}%</b>`,
    `Community Total R: <b>${formatR(report.totalR)}</b>`,
    `Trading Plans: <b>${report.totalPlans}</b> (Reviewed: ${report.reviewedPlans})`
  ]

  if (report.mostTradedSymbol) {
    lines.push(`Most Traded Pair: <b>${escapeHtml(report.mostTradedSymbol)}</b>`)
  }

  if (report.topPerformers.length > 0) {
    lines.push("", "🏆 <b>Top Performers (by R):</b>")
    const medals = ["🥇", "🥈", "🥉"]
    report.topPerformers.forEach((p, idx) => {
      const m = idx < 3 ? medals[idx] : `${idx + 1}.`
      lines.push(
        `${m} <b>@${escapeHtml(p.handle)}</b> · ${formatR(p.totalR)} (${p.winrate}% WR · ${p.trades}x)`
      )
    })
  } else {
    lines.push("", "📭 Belum ada trade tercatat minggu ini.")
  }

  return lines.join("\n")
}

export function formatPlansSummary(
  plans: (typeof tradingPlans.$inferSelect)[],
  todayKey: string,
  weekKey: string
): { text: string; keyboard: InlineKeyboard } {
  const todayPlans = plans.filter((p) => p.periodType === "daily" && p.periodKey === todayKey)
  const weekPlans = plans.filter((p) => p.periodType === "weekly" && p.periodKey === weekKey)

  const lines: string[] = [
    "🗺 <b>ΦARK Trading Plans Kamu</b>",
    `Daily (${todayKey}): <b>${todayPlans.length}</b> · Weekly (${weekKey}): <b>${weekPlans.length}</b>`,
    ""
  ]

  const renderItem = (p: typeof tradingPlans.$inferSelect) => {
    const biasIcon = p.bias === "bullish" ? "🟢" : p.bias === "bearish" ? "🔴" : "⚪️"
    const revIcon =
      p.reviewOutcome === "valid"
        ? "✅ Valid"
        : p.reviewOutcome === "invalidated"
          ? "❌ Invalid"
          : p.reviewOutcome === "no_trade"
            ? "🧘 No Trade"
            : "⏳ Pending"
    lines.push(
      `${biasIcon} <b>${escapeHtml(p.symbol)}</b> (${p.periodType.toUpperCase()} · ${p.bias.toUpperCase()}) · ${revIcon}`
    )
    lines.push(`   <i>${escapeHtml(p.narrative.slice(0, 90))}</i>`)
  }

  if (todayPlans.length > 0) {
    lines.push("<b>Hari Ini:</b>")
    todayPlans.slice(0, 5).forEach(renderItem)
    lines.push("")
  }
  if (weekPlans.length > 0) {
    lines.push("<b>Minggu Ini:</b>")
    weekPlans.slice(0, 3).forEach(renderItem)
    lines.push("")
  }
  if (todayPlans.length === 0 && weekPlans.length === 0) {
    lines.push("Belum ada plan aktif untuk periode ini. Kunci bias kamu lewat tombol di bawah.")
  }

  const kb = new InlineKeyboard()
    .text("➕ Buat Trading Plan", "plan:new")
    .text("📝 After-Day Review", "plan:review_list")

  return { text: lines.join("\n"), keyboard: kb }
}

export function formatSchedulerPanel(
  settings: SchedulerSettingsRecord,
  fallbackChats: string[]
): { text: string; keyboard: InlineKeyboard } {
  const targetDesc = settings.targetChatId
    ? `<code>${escapeHtml(settings.targetChatId)}</code>${settings.targetThreadId ? ` (Topic #${settings.targetThreadId})` : ""}`
    : fallbackChats.length > 0
      ? `<i>Auto dari Role Broadcast (${fallbackChats.length} chat)</i>`
      : "<i>Belum diset (klik tombol Set Grup Ini di grup target)</i>"

  const currencies =
    settings.newsAlertCurrencies.length > 0 ? settings.newsAlertCurrencies.join(", ") : "ALL"

  const lines = [
    "⚙️ <b>ΦARK Auto-Scheduler · Desk Ops</b>",
    "",
    `📍 Target Chat: ${targetDesc}`,
    "",
    `1. <b>Weekly Report:</b> ${settings.weeklyReportEnabled ? "✅ ON" : "⛔️ OFF"} · Setiap <b>${getDayNameId(settings.weeklyReportDay)} ${String(settings.weeklyReportHourWib).padStart(2, "0")}:00 WIB</b>`,
    `2. <b>Weekly Challenge:</b> ${settings.challengeAnnounceEnabled ? "✅ ON" : "⛔️ OFF"} · Setiap <b>Senin ${String(settings.challengeAnnounceHourWib).padStart(2, "0")}:00 WIB</b>`,
    `3. <b>High-Impact News Alert:</b> ${settings.newsAlertEnabled ? "✅ ON" : "⛔️ OFF"} · <b>H-${settings.newsAlertMinutesBefore} menit</b> (${escapeHtml(currencies)})`,
    `4. <b>Daily Reminders (/reminder):</b> ${settings.dailyReminderEnabled ? "✅ ON" : "⛔️ OFF"}`,
    "",
    "<b>Perintah detail:</b>",
    "• <code>/scheduler report sun 20</code> (hari + jam WIB)",
    "• <code>/scheduler challenge 8</code> (jam Senin WIB)",
    "• <code>/scheduler news 30 USD,EUR,GBP</code> (menit + currency/ALL)",
    "• <code>/scheduler target here</code> atau <code>/scheduler target &lt;chatId&gt; [threadId]</code>"
  ]

  const kb = new InlineKeyboard()
    .text(
      `Weekly Report: ${settings.weeklyReportEnabled ? "ON ✅" : "OFF ⛔️"}`,
      "sched:toggle:weeklyReportEnabled"
    )
    .row()
    .text(
      `Weekly Challenge: ${settings.challengeAnnounceEnabled ? "ON ✅" : "OFF ⛔️"}`,
      "sched:toggle:challengeAnnounceEnabled"
    )
    .row()
    .text(
      `High-Impact News: ${settings.newsAlertEnabled ? "ON ✅" : "OFF ⛔️"}`,
      "sched:toggle:newsAlertEnabled"
    )
    .row()
    .text(
      `Daily Reminders: ${settings.dailyReminderEnabled ? "ON ✅" : "OFF ⛔️"}`,
      "sched:toggle:dailyReminderEnabled"
    )
    .row()
    .text("News H-15m", "sched:newsmin:15")
    .text("News H-30m", "sched:newsmin:30")
    .text("News H-60m", "sched:newsmin:60")
    .row()
    .text("📍 Set Chat Ini sbg Target", "sched:target:here")
    .row()
    .text("▶️ Test Report", "sched:test:report")
    .text("▶️ Test Challenge", "sched:test:challenge")
    .text("▶️ Test News", "sched:test:news")

  return { text: lines.join("\n"), keyboard: kb }
}

export function formatNewsAlertMessage(
  ev: NormalizedEconomicEvent,
  minutesBefore: number
): string {
  const evDate = new Date(ev.timestampMs)
  const fp = [
    ev.forecast ? `Forecast: <b>${escapeHtml(ev.forecast)}</b>` : null,
    ev.previous ? `Previous: <b>${escapeHtml(ev.previous)}</b>` : null
  ]
    .filter(Boolean)
    .join(" · ")

  return [
    `🚨 <b>HIGH-IMPACT NEWS ALERT (H-${minutesBefore}m)</b>`,
    "",
    `🔴 <b>[${escapeHtml(ev.country)}] ${escapeHtml(ev.title)}</b>`,
    `🕒 Rilis: <b>${formatWibDateTime(evDate)}</b>`,
    fp ? `📊 ${fp}` : null,
    "",
    "<i>Jaga manajemen risiko, hindari over-leverage saat rilis berita berdampak tinggi.</i>"
  ]
    .filter((x): x is string => x !== null)
    .join("\n")
}
