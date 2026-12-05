import { InlineKeyboard } from "grammy"
import type {
  ActiveSession,
  JournalWizardSession,
  PlanWizardSession,
  ReviewWizardSession
} from "./types"
import { escapeHtml, formatAssetShort, formatPnl, formatR } from "./utils"

const SESSION_TTL_MS = 15 * 60 * 1000
const DEFAULT_MAX_SESSIONS = 2_000

export class WizardSessionStore {
  private readonly sessions = new Map<number, ActiveSession>()
  private readonly timer: ReturnType<typeof setInterval>
  private readonly maxSessions: number

  constructor(maxSessions = DEFAULT_MAX_SESSIONS) {
    this.maxSessions = Math.max(100, maxSessions)
    this.timer = setInterval(() => {
      this.sweepExpired(Date.now())
    }, 60_000)
    this.timer.unref?.()
  }

  private sweepExpired(now: number): void {
    for (const [uid, sess] of this.sessions.entries()) {
      if (now > sess.expiresAt) {
        this.sessions.delete(uid)
      }
    }
  }

  get(tgUserId: number): ActiveSession | null {
    const sess = this.sessions.get(tgUserId)
    if (!sess) return null
    if (Date.now() > sess.expiresAt) {
      this.sessions.delete(tgUserId)
      return null
    }
    return sess
  }

  set(tgUserId: number, session: ActiveSession): void {
    const now = Date.now()
    session.expiresAt = now + SESSION_TTL_MS
    if (this.sessions.has(tgUserId)) {
      this.sessions.delete(tgUserId)
    } else if (this.sessions.size >= this.maxSessions) {
      this.sweepExpired(now)
      while (this.sessions.size >= this.maxSessions) {
        const oldestKey = this.sessions.keys().next().value
        if (oldestKey === undefined) break
        this.sessions.delete(oldestKey)
      }
    }
    this.sessions.set(tgUserId, session)
  }

  delete(tgUserId: number): boolean {
    return this.sessions.delete(tgUserId)
  }

  stop(): void {
    clearInterval(this.timer)
    this.sessions.clear()
  }
}

export function createJournalSession(
  userId: string,
  chatId: number,
  threadId?: number
): JournalWizardSession {
  return {
    kind: "journal",
    step: "asset",
    userId,
    chatId,
    threadId,
    assetClass: "indices",
    symbol: "",
    direction: "long",
    outcome: "OPEN",
    rMultiple: null,
    netPnl: null,
    session: "",
    confluence: "",
    photoFileId: null,
    submitting: false,
    expiresAt: Date.now() + SESSION_TTL_MS
  }
}

export function buildJournalPrompt(s: JournalWizardSession): {
  text: string
  keyboard?: InlineKeyboard
} {
  switch (s.step) {
    case "asset":
      return {
        text: "📊 <b>Journal Step 1/9</b> — Pilih asset class:",
        keyboard: new InlineKeyboard()
          .text("Forex", "jw:asset:forex")
          .text("Commodities / Gold", "jw:asset:commodities")
          .row()
          .text("Indices", "jw:asset:indices")
          .text("Crypto", "jw:asset:crypto")
          .row()
          .text("❌ Batal", "jw:cancel")
      }
    case "symbol":
      return {
        text: `📊 <b>Journal Step 2/9</b> — Ketik pair/symbol (Asset: <b>${formatAssetShort(s.assetClass)}</b>)\nContoh: <code>NQ1!</code>, <code>XAUUSD</code>, <code>EURUSD</code>, <code>BTCUSDT</code>`
      }
    case "direction":
      return {
        text: `📊 <b>Journal Step 3/9</b> — Pilih arah posisi untuk <b>${escapeHtml(s.symbol)}</b>:`,
        keyboard: new InlineKeyboard()
          .text("🟢 LONG / BUY", "jw:dir:long")
          .text("🔴 SHORT / SELL", "jw:dir:short")
          .row()
          .text("❌ Batal", "jw:cancel")
      }
    case "status":
      return {
        text: "📊 <b>Journal Step 4/9</b> — Hasil / Status trade:",
        keyboard: new InlineKeyboard()
          .text("✅ WIN", "jw:status:WIN")
          .text("❌ LOSS", "jw:status:LOSS")
          .row()
          .text("➖ BE (0R)", "jw:status:BE")
          .text("⏳ OPEN", "jw:status:OPEN")
          .row()
          .text("❌ Batal", "jw:cancel")
      }
    case "rr":
      return {
        text: `📊 <b>Journal Step 5/9</b> — Ketik jumlah R-Multiple (${s.outcome}), contoh: <code>2.5</code> atau <code>1</code>:`
      }
    case "pnl":
      return {
        text: "📊 <b>Journal Step 6/9</b> — Ketik Net PnL USD (contoh: <code>450</code> atau <code>-150</code>), atau tekan Skip:",
        keyboard: new InlineKeyboard().text("⏭ Skip PnL", "jw:pnl:skip")
      }
    case "session":
      return {
        text: "📊 <b>Journal Step 7/9</b> — Pilih Killzone / Session:",
        keyboard: new InlineKeyboard()
          .text("Asia", "jw:sess:Asia")
          .text("London", "jw:sess:London")
          .row()
          .text("NY AM", "jw:sess:NY AM")
          .text("NY PM", "jw:sess:NY PM")
          .row()
          .text("⏭ Skip", "jw:sess:skip")
      }
    case "confluence":
      return {
        text: "📊 <b>Journal Step 8/9</b> — Ketik confluence / catatan setup (atau tekan Skip):",
        keyboard: new InlineKeyboard().text("⏭ Skip Confluence", "jw:conf:skip")
      }
    case "screenshot":
      return {
        text: "📊 <b>Journal Step 9/9</b> — Kirim screenshot chart (opsional), atau tekan Skip:",
        keyboard: new InlineKeyboard().text("⏭ Skip Screenshot", "jw:photo:skip")
      }
    case "confirm": {
      const lines = [
        "📋 <b>Konfirmasi Trade Journal</b>",
        "",
        `Asset: <b>${formatAssetShort(s.assetClass)}</b>`,
        `Symbol: <b>${escapeHtml(s.symbol)}</b>`,
        `Direction: <b>${s.direction.toUpperCase()}</b>`,
        `Status: <b>${s.outcome}</b>${s.rMultiple !== null ? ` (${formatR(s.rMultiple)})` : ""}`
      ]
      if (s.netPnl !== null) lines.push(`Net PnL: <b>${formatPnl(s.netPnl)}</b>`)
      if (s.session) lines.push(`Session: <b>${escapeHtml(s.session)}</b>`)
      if (s.confluence) lines.push(`Confluence: ${escapeHtml(s.confluence)}`)
      if (s.photoFileId) lines.push("Screenshot: ✅ terlampir")
      lines.push("", "Tekan Submit untuk menyimpan ke ΦARK:")
      return {
        text: lines.join("\n"),
        keyboard: new InlineKeyboard()
          .text("✅ Submit Trade", "jw:confirm:yes")
          .text("❌ Batal", "jw:confirm:no")
      }
    }
  }
}

export function createPlanSession(
  userId: string,
  chatId: number,
  threadId?: number
): PlanWizardSession {
  return {
    kind: "plan",
    step: "period",
    userId,
    chatId,
    threadId,
    periodType: "daily",
    assetClass: "indices",
    symbol: "",
    bias: "bullish",
    narrative: "",
    keyLevels: "",
    invalidation: "",
    photoFileId: null,
    submitting: false,
    expiresAt: Date.now() + SESSION_TTL_MS
  }
}

export function buildPlanPrompt(s: PlanWizardSession): {
  text: string
  keyboard?: InlineKeyboard
} {
  switch (s.step) {
    case "period":
      return {
        text: "🗺 <b>Trading Plan Step 1/7</b> — Pilih periode plan:",
        keyboard: new InlineKeyboard()
          .text("📅 Daily Plan", "pw:period:daily")
          .text("📆 Weekly Plan", "pw:period:weekly")
          .row()
          .text("❌ Batal", "pw:cancel")
      }
    case "asset":
      return {
        text: "🗺 <b>Trading Plan Step 2/7</b> — Pilih asset class:",
        keyboard: new InlineKeyboard()
          .text("Forex", "pw:asset:forex")
          .text("Commodities / Gold", "pw:asset:commodities")
          .row()
          .text("Indices", "pw:asset:indices")
          .text("Crypto", "pw:asset:crypto")
          .row()
          .text("❌ Batal", "pw:cancel")
      }
    case "symbol":
      return {
        text: `🗺 <b>Trading Plan Step 3/7</b> — Ketik symbol/pair (Asset: <b>${formatAssetShort(s.assetClass)}</b>):`
      }
    case "bias":
      return {
        text: `🗺 <b>Trading Plan Step 4/7</b> — Bias utama untuk <b>${escapeHtml(s.symbol)}</b>:`,
        keyboard: new InlineKeyboard()
          .text("🟢 Bullish", "pw:bias:bullish")
          .text("🔴 Bearish", "pw:bias:bearish")
          .text("⚪️ Neutral", "pw:bias:neutral")
      }
    case "narrative":
      return {
        text: "🗺 <b>Trading Plan Step 5/7</b> — Ketik narasi &amp; skenario HTF/MTF kamu:"
      }
    case "levels":
      return {
        text: "🗺 <b>Trading Plan Step 6/7</b> — Ketik Key Levels &amp; Invalidation (bisa pisahkan dengan <code>|</code>, contoh: <code>PDH 21450, FVG 21380 | Invalid di bawah 21320</code>), atau Skip:",
        keyboard: new InlineKeyboard().text("⏭ Skip Levels", "pw:levels:skip")
      }
    case "screenshot":
      return {
        text: "🗺 <b>Trading Plan Step 7/7</b> — Kirim screenshot chart analisa (opsional), atau tekan Skip:",
        keyboard: new InlineKeyboard().text("⏭ Skip Chart", "pw:photo:skip")
      }
    case "confirm": {
      const lines = [
        "📋 <b>Konfirmasi Trading Plan</b>",
        "",
        `Periode: <b>${s.periodType.toUpperCase()}</b>`,
        `Symbol: <b>${escapeHtml(s.symbol)}</b> (${formatAssetShort(s.assetClass)})`,
        `Bias: <b>${s.bias.toUpperCase()}</b>`,
        `Narrative: ${escapeHtml(s.narrative)}`
      ]
      if (s.keyLevels) lines.push(`Key Levels: ${escapeHtml(s.keyLevels)}`)
      if (s.invalidation) lines.push(`Invalidation: ${escapeHtml(s.invalidation)}`)
      if (s.photoFileId) lines.push("Chart: ✅ terlampir")
      lines.push("", "Tekan Submit untuk menyimpan plan:")
      return {
        text: lines.join("\n"),
        keyboard: new InlineKeyboard()
          .text("✅ Simpan Plan", "pw:confirm:yes")
          .text("❌ Batal", "pw:confirm:no")
      }
    }
  }
}

export function buildReviewPrompt(s: ReviewWizardSession): {
  text: string
  keyboard?: InlineKeyboard
} {
  if (s.step === "notes") {
    return {
      text: `📝 <b>After-Day Review — ${escapeHtml(s.symbol)} (${s.outcome.toUpperCase()})</b>\nKetik catatan evaluasi akhir hari (atau tekan Skip):`,
      keyboard: new InlineKeyboard().text("⏭ Skip Catatan", "rw:notes:skip")
    }
  }
  return {
    text: "🖼 Kirim screenshot chart After-Market (opsional), atau tekan Selesai:",
    keyboard: new InlineKeyboard().text("✅ Selesai Tanpa Foto", "rw:photo:skip")
  }
}
