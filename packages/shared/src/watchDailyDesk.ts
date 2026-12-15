import type { TradeDeskSnapshot, TradeDirection } from "./schemas"
import type {
  WatchDeskContextInstrument,
  WatchDeskDayBoundary,
  WatchDeskGroup,
  WatchDeskLedgerCell,
  WatchDeskLedgerResponse,
  WatchDeskLiveInstrument
} from "./watch"
import type { DailyActionSheetItem } from "./watchDecisionRules"
import type { PodShopCircuitBreakerInput, PodShopOpenRiskLeg, PodShopRiskGate } from "./watchIntradayRisk"
import { computeRMultiple } from "./trading"
import { computeFxNotionalAndUnits } from "./watchCanonicalSizing"
import { normalizeCurrencyCode } from "./news"

export const DAILY_DESK_IDS = [
  "XAUUSD", "XAGUSD", "XPTUSD", "HG1", "CL1", "BZ1", "US100", "US500", "US30", "BTCUSD", "ETHUSD",
  "EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "USDCAD", "USDCHF", "NZDUSD", "DXY",
  "EURGBP", "EURJPY", "EURAUD", "EURCAD", "EURCHF", "EURNZD",
  "GBPJPY", "GBPAUD", "GBPCAD", "GBPCHF", "GBPNZD",
  "AUDJPY", "AUDCAD", "AUDCHF", "AUDNZD",
  "NZDJPY", "NZDCAD", "NZDCHF", "CADJPY", "CADCHF", "CHFJPY"
] as const

export type DailyDeskId = (typeof DAILY_DESK_IDS)[number]

const NY_TZ = "America/New_York"
const DAY_MS = 86_400_000
const NY_DAY_ROLL_HOUR_MS = 26 * 3_600_000

const NY_PARTS_FORMATTER = new Intl.DateTimeFormat("en-US", {
  timeZone: NY_TZ, year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
})

function nyParts(utcMs: number) {
  const parts = NY_PARTS_FORMATTER.formatToParts(new Date(utcMs))
  const read = (type: Intl.DateTimeFormatPartTypes): number => {
    const found = parts.find((p) => p.type === type)
    return found ? Number(found.value) : 0
  }
  return {
    year: read("year"), month: read("month"), day: read("day"),
    hour: read("hour"), minute: read("minute"), second: read("second")
  }
}

function nyOffsetMs(utcMs: number): number {
  const p = nyParts(utcMs)
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(utcMs / 1000) * 1000
}

function nyWallTimeToUtcMs(year: number, month: number, day: number, hour: number): number {
  const guess = Date.UTC(year, month - 1, day, hour, 0, 0)
  const firstOffset = nyOffsetMs(guess)
  const firstCandidate = guess - firstOffset
  const secondOffset = nyOffsetMs(firstCandidate)
  return secondOffset === firstOffset ? firstCandidate : guess - secondOffset
}

export function deskTradingDayStartUtc(boundary: WatchDeskDayBoundary, now: Date): Date {
  const nowMs = now.getTime()
  if (boundary === "UTC0") {
    const d = new Date(nowMs)
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
  }
  const boundaryHour = boundary === "NY17" ? 17 : 16
  const local = nyParts(nowMs)
  let dayUtcMs = Date.UTC(local.year, local.month - 1, local.day)
  if (local.hour < boundaryHour) dayUtcMs -= DAY_MS
  const dayDate = new Date(dayUtcMs)
  return new Date(nyWallTimeToUtcMs(dayDate.getUTCFullYear(), dayDate.getUTCMonth() + 1, dayDate.getUTCDate(), boundaryHour))
}

const DESK_FX_CURRENCIES: Readonly<Record<string, true>> = {
  USD: true, EUR: true, GBP: true, JPY: true, AUD: true, NZD: true, CAD: true, CHF: true
}
const DXY_EXPOSURE = ["USD", "EUR", "JPY", "GBP", "CAD", "CHF"] as const
const CHINA_SENSITIVE_DESK_IDS: Readonly<Record<string, true>> = { XAGUSD: true, HG1: true }
const OIL_DESK_IDS = ["CL1", "BZ1"] as const
const OIL_EVENT_TITLE_RE = /crude|\boil\b|opec|\beia\b|petroleum|api weekly/i

export function deskCurrencyExposure(deskId: string): readonly string[] {
  if (deskId === "DXY") return DXY_EXPOSURE
  if (deskId.length === 6) {
    const base = deskId.slice(0, 3)
    const quote = deskId.slice(3)
    if (DESK_FX_CURRENCIES[base] && DESK_FX_CURRENCIES[quote]) return [base, quote]
  }
  return ["USD"]
}

function deskIdsForCurrency(ccy: string): string[] {
  if (ccy === "CNY" || ccy === "CNH") {
    return DAILY_DESK_IDS.filter(
      (id) => CHINA_SENSITIVE_DESK_IDS[id] === true || (id !== "DXY" && deskCurrencyExposure(id).includes("AUD"))
    )
  }
  if (!DESK_FX_CURRENCIES[ccy]) return []
  return DAILY_DESK_IDS.filter((id) => deskCurrencyExposure(id).includes(ccy))
}

const EVENT_CURRENCY_TOKEN_RE = /\b(USD|EUR|GBP|JPY|AUD|NZD|CAD|CHF|CNY|CNH|US|EU|GB|UK|JP|AU|NZ|CA|CH|CN)\b/g

export function resolveEventDeskIds(country: string, title: string): string[] {
  const direct = normalizeCurrencyCode(country, country).toUpperCase()
  let ids = deskIdsForCurrency(direct)
  if (ids.length === 0) {
    const tokens = (title ?? "").toUpperCase().match(EVENT_CURRENCY_TOKEN_RE) ?? []
    for (const token of tokens) {
      ids = deskIdsForCurrency(normalizeCurrencyCode(token, token).toUpperCase())
      if (ids.length > 0) break
    }
  }
  if (!OIL_EVENT_TITLE_RE.test(title ?? "")) return ids
  const merged = new Set<string>([...ids, ...OIL_DESK_IDS])
  return DAILY_DESK_IDS.filter((id) => merged.has(id))
}

export interface DeskSwingView {
  readonly bucket: string
  readonly direction: "LONG" | "SHORT" | "FLAT"
  readonly horizon: string | null
  readonly maxRiskScalar: number | null
  readonly entryTrigger: number | null
  readonly invalidationLevel: number | null
  readonly vetoActive: boolean
}

function normalizeSwingDirection(raw: string | null | undefined): "LONG" | "SHORT" | "FLAT" {
  const s = (raw ?? "").trim().toUpperCase()
  if (s === "LONG" || s === "BUY" || s === "BULL" || s === "BULLISH") return "LONG"
  if (s === "SHORT" || s === "SELL" || s === "BEAR" || s === "BEARISH") return "SHORT"
  return "FLAT"
}

function finiteOrNull(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null
}

export function toDeskSwingView(item: DailyActionSheetItem): DeskSwingView {
  const bucket = String(item.bucket ?? "FLAT_VETOED")
  const vetoed = item.vetoActive === true || bucket === "FLAT_VETOED"
  return {
    bucket,
    direction: vetoed ? "FLAT" : normalizeSwingDirection(item.direction),
    horizon: item.horizon ?? null,
    maxRiskScalar: finiteOrNull(item.maxRiskScalar),
    entryTrigger: finiteOrNull(item.entryTrigger),
    invalidationLevel: finiteOrNull(item.invalidationLevel),
    vetoActive: vetoed
  }
}

export interface DeskNextEvent {
  readonly title: string
  readonly impact: "High" | "Medium"
  readonly minutesUntil: number
}

export interface DeskCardVerdictInput {
  readonly live: WatchDeskLiveInstrument | null
  readonly context: WatchDeskContextInstrument | null
  readonly swing: DeskSwingView | null
  readonly nextEvent: DeskNextEvent | null
  readonly riskGate: PodShopRiskGate
  readonly riskScalar: number
}

export interface DeskVerdictReason {
  readonly code: string
  readonly id: string
  readonly en: string
}

export interface DeskCardVerdictPlan {
  readonly id: string
  readonly en: string
}

export interface DeskCardVerdict {
  readonly tone: "GO" | "CAUTION" | "STOP" | "OFF"
  readonly alignment: "WITH_SWING" | "AGAINST_SWING" | "INSIDE_NOISE" | "NO_SWING" | "FLAT"
  readonly sizeScalar: number | null
  readonly reasons: readonly DeskVerdictReason[]
  readonly plan: DeskCardVerdictPlan | null
}

function formatNumberFixed(value: number, maxDecimals: number, decimalSep: string, groupSep: string): string {
  if (!Number.isFinite(value)) return ""
  const decimals = Math.max(0, Math.min(8, maxDecimals))
  const rounded = Number(value.toFixed(decimals))
  const fixed = Math.abs(rounded).toFixed(decimals)
  const dotIdx = fixed.indexOf(".")
  const intRaw = dotIdx === -1 ? fixed : fixed.slice(0, dotIdx)
  const fracRaw = dotIdx === -1 ? "" : fixed.slice(dotIdx + 1)
  const frac = fracRaw.replace(/0+$/, "")
  const grouped = intRaw.replace(/\B(?=(\d{3})+(?!\d))/g, groupSep)
  const body = frac ? `${grouped}${decimalSep}${frac}` : grouped
  return rounded < 0 ? `-${body}` : body
}

const fmtPriceId = (v: number, d: number) => formatNumberFixed(v, d, ",", ".")
const fmtPriceEn = (v: number, d: number) => formatNumberFixed(v, d, ".", ",")
const fmtSizeId = (v: number) => formatNumberFixed(v, 4, ",", ".")
const fmtSizeEn = (v: number) => formatNumberFixed(v, 4, ".", ",")
const fmtMinutesId = (v: number) => formatNumberFixed(v, 1, ",", ".")
const fmtMinutesEn = (v: number) => formatNumberFixed(v, 1, ".", ",")

function round4(value: number): number {
  if (!Number.isFinite(value)) return 0
  const rounded = Number(value.toFixed(4))
  return Object.is(rounded, -0) ? 0 : rounded
}

function buildPlanText(swing: DeskSwingView, sizeScalar: number | null, context: WatchDeskContextInstrument | null): DeskCardVerdictPlan | null {
  if (!swing || swing.vetoActive || swing.bucket === "FLAT_VETOED" || swing.direction === "FLAT") return null
  const decimals = context && Number.isFinite(context.priceDecimals) ? Math.max(0, Math.min(8, Math.trunc(context.priceDecimals))) : 5
  const dir = swing.direction
  const bias = swing.horizon ? `Bias ${dir} ${swing.horizon}` : `Bias ${dir}`
  const idParts = [bias]
  const enParts = [bias]
  if (swing.entryTrigger !== null) {
    idParts.push(`entry dekat ${fmtPriceId(swing.entryTrigger, decimals)}`)
    enParts.push(`entry near ${fmtPriceEn(swing.entryTrigger, decimals)}`)
  }
  if (swing.invalidationLevel !== null) {
    if (dir === "LONG") {
      idParts.push(`batal di bawah ${fmtPriceId(swing.invalidationLevel, decimals)}`)
      enParts.push(`cancel below ${fmtPriceEn(swing.invalidationLevel, decimals)}`)
    } else {
      idParts.push(`batal di atas ${fmtPriceId(swing.invalidationLevel, decimals)}`)
      enParts.push(`cancel above ${fmtPriceEn(swing.invalidationLevel, decimals)}`)
    }
  }
  if (sizeScalar !== null) {
    idParts.push(`ukuran ${fmtSizeId(sizeScalar)}×`)
    enParts.push(`size ${fmtSizeEn(sizeScalar)}×`)
  }
  return { id: idParts.join(" · "), en: enParts.join(" · ") }
}

export function buildDeskCardVerdict(input: DeskCardVerdictInput): DeskCardVerdict {
  const live = input.live
  const swing = input.swing
  const status = live?.status ?? []
  const offReasons: DeskVerdictReason[] = []
  const stopReasons: DeskVerdictReason[] = []
  const cautionReasons: DeskVerdictReason[] = []
  const pushUnique = (list: DeskVerdictReason[], reason: DeskVerdictReason) => {
    if (!list.some((r) => r.code === reason.code)) list.push(reason)
  }
  if (!live) {
    pushUnique(offReasons, { code: "NO_ANCHOR", id: "Belum ada anchor harga hari ini.", en: "No price anchor for today yet." })
  } else {
    if (!live.marketOpen || status.includes("MARKET_CLOSED")) {
      pushUnique(offReasons, { code: "MARKET_CLOSED", id: "Pasar sedang tutup.", en: "Market is closed." })
    }
    if (status.includes("STALE") || live.price === null || !Number.isFinite(live.price) || live.priceTsUtc === null || live.priceAgeSec === null || !Number.isFinite(live.priceAgeSec)) {
      pushUnique(offReasons, { code: "STALE", id: "Harga basi; tunggu umpan segar.", en: "Price is stale; wait for a fresh feed." })
    }
    if (live.anchorSource === null || status.includes("NO_ANCHOR")) {
      pushUnique(offReasons, { code: "NO_ANCHOR", id: "Belum ada anchor harga hari ini.", en: "No price anchor for today yet." })
    }
  }
  if (input.riskGate === "LOCKOUT") {
    pushUnique(stopReasons, { code: "RISK_LOCKOUT", id: "Gate risiko LOCKOUT: berhenti trading hari ini.", en: "Risk gate is LOCKOUT: stop trading for today." })
  }
  const ev = input.nextEvent
  if (ev && ev.impact === "High" && ev.minutesUntil >= -15 && ev.minutesUntil <= 5) {
    pushUnique(stopReasons, {
      code: "EVENT_LOCK",
      id: ev.minutesUntil >= 0
        ? `${ev.title} rilis ${fmtMinutesId(ev.minutesUntil)} mnt lagi: jangan entry sampai 15 mnt setelah rilis.`
        : `${ev.title} baru rilis ${fmtMinutesId(-ev.minutesUntil)} mnt lalu: jangan entry sampai 15 mnt setelah rilis.`,
      en: ev.minutesUntil >= 0
        ? `${ev.title} releases in ${fmtMinutesEn(ev.minutesUntil)} min: no entries until 15 min after the release.`
        : `${ev.title} released ${fmtMinutesEn(-ev.minutesUntil)} min ago: no entries until 15 min after the release.`
    })
  }
  const swingVetoed = swing !== null && (swing.vetoActive || swing.bucket === "FLAT_VETOED")
  if (swingVetoed) {
    pushUnique(stopReasons, { code: "SWING_VETO", id: "Sistem swing 20D memveto aset ini hari ini: jangan buka posisi baru.", en: "The 20D swing system vetoes this asset today: no new positions." })
  }
  const changeSigma = finiteOrNull(live?.changeSigma ?? null)
  let alignment: DeskCardVerdict["alignment"]
  if (!swing) alignment = "NO_SWING"
  else if (swing.direction === "FLAT" || swing.bucket === "FLAT_VETOED") alignment = "FLAT"
  else if (changeSigma === null || Math.abs(changeSigma) < 0.5) alignment = "INSIDE_NOISE"
  else if ((swing.direction === "LONG" && changeSigma > 0) || (swing.direction === "SHORT" && changeSigma < 0)) alignment = "WITH_SWING"
  else alignment = "AGAINST_SWING"
  if (ev && ev.minutesUntil >= 0) {
    if (ev.impact === "High" && ev.minutesUntil <= 60) {
      pushUnique(cautionReasons, {
        code: "EVENT_HIGH_SOON",
        id: `Event ${ev.title} dalam ${fmtMinutesId(ev.minutesUntil)} mnt: kurangi risiko.`,
        en: `Event ${ev.title} in ${fmtMinutesEn(ev.minutesUntil)} min: reduce risk.`
      })
    } else if (ev.impact === "Medium" && ev.minutesUntil <= 15) {
      pushUnique(cautionReasons, {
        code: "EVENT_MEDIUM_SOON",
        id: `Event menengah ${ev.title} dalam ${fmtMinutesId(ev.minutesUntil)} mnt: hati-hati.`,
        en: `Medium event ${ev.title} in ${fmtMinutesEn(ev.minutesUntil)} min: stay cautious.`
      })
    }
  }
  if (live && (live.rangeBucket === "p80-95" || live.rangeBucket === ">p95" || status.includes("RANGE_EXTENDED") || status.includes("RANGE_EXHAUSTED"))) {
    pushUnique(cautionReasons, { code: "RANGE_EXTENDED", id: "Range hari ini sudah lebar (≥ p80); jangan kejar.", en: "Today's range is already wide (≥ p80); don't chase." })
  }
  const chasing = swing !== null && changeSigma !== null &&
    ((swing.direction === "LONG" && changeSigma >= 1.5) || (swing.direction === "SHORT" && changeSigma <= -1.5))
  if (chasing) {
    pushUnique(cautionReasons, { code: "CHASE", id: "Harga sudah terlalu jauh searah swing (≥ 1,5σ); tunggu tarikan.", en: "Price is stretched with the swing (≥ 1.5σ); wait for a pullback." })
  }
  if (alignment === "AGAINST_SWING") {
    const waitPullback = swing?.bucket === "WAIT_PULLBACK"
    pushUnique(cautionReasons, waitPullback
      ? { code: "COUNTER_MOVE", id: "Harga sedang di zona pullback: tunggu harga masuk area entry.", en: "Price is in the pullback zone: wait for price to reach the entry area." }
      : { code: "COUNTER_MOVE", id: "Harga bergerak melawan bias swing (> 0,5σ).", en: "Price is moving against the swing bias (> 0.5σ)." })
  }
  const entry = finiteOrNull(swing?.entryTrigger ?? null)
  const price = finiteOrNull(live?.price ?? null)
  const sigmaPct = finiteOrNull(input.context?.sigma1dPct ?? null)
  if (swing && swing.bucket === "WAIT_PULLBACK" && entry !== null && price !== null && sigmaPct !== null && sigmaPct > 0) {
    const distSigma = ((swing.direction === "LONG" ? price - entry : entry - price) / entry) * 100 / sigmaPct
    if ((swing.direction === "LONG" || swing.direction === "SHORT") && distSigma > 0.25) {
      const decimals = input.context?.priceDecimals ?? 2
      pushUnique(cautionReasons, {
        code: "WAIT_ENTRY",
        id: `Belum di area entry: tunggu harga ke ${fmtPriceId(entry, decimals)} (masih ${formatNumberFixed(distSigma, 2, ",", ".")}σ).`,
        en: `Not at the entry area yet: wait for ${fmtPriceEn(entry, decimals)} (${formatNumberFixed(distSigma, 2, ".", ",")}σ away).`
      })
    }
  }
  if (input.riskGate === "HALF_SIZE") {
    pushUnique(cautionReasons, { code: "GATE_HALF", id: "Gate risiko HALF_SIZE: ukuran dipotong setengah.", en: "Risk gate is HALF_SIZE: size is cut in half." })
  }
  if (!swing || (swing.direction === "FLAT" && !swingVetoed)) {
    pushUnique(cautionReasons, { code: "NO_SWING", id: "Belum ada bias swing 20D.", en: "No 20D swing bias yet." })
  }
  let tone: DeskCardVerdict["tone"]
  let reasons: DeskVerdictReason[]
  if (offReasons.length > 0) {
    tone = "OFF"
    reasons = [...offReasons, ...stopReasons, ...cautionReasons]
  } else if (stopReasons.length > 0) {
    tone = "STOP"
    reasons = [...stopReasons, ...cautionReasons]
  } else if (cautionReasons.length > 0) {
    tone = "CAUTION"
    reasons = [...cautionReasons]
  } else {
    tone = "GO"
    reasons = []
  }
  const riskScalarSafe = Number.isFinite(input.riskScalar) && input.riskScalar > 0 ? input.riskScalar : 0
  let sizeScalar: number | null
  if (tone === "STOP" || tone === "OFF") sizeScalar = 0
  else if (!swing) sizeScalar = null
  else sizeScalar = round4((finiteOrNull(swing.maxRiskScalar) ?? 0) * riskScalarSafe)
  return { tone, alignment, sizeScalar, reasons, plan: buildPlanText(swing as DeskSwingView, sizeScalar, input.context) }
}

export interface DeskJournalTrade {
  readonly symbol: string
  readonly direction: string | null
  readonly entryPrice?: number | null
  readonly stopLoss?: number | null
  readonly initialStopLoss?: number | null
  readonly exitPrice?: number | null
  readonly rMultiple?: number | null
  readonly riskAmount?: number | null
  readonly netPnl?: number | null
  readonly openedAt?: string | null
  readonly closedAt?: string | null
}

const JOURNAL_SYMBOL_ALIASES: Readonly<Record<string, string>> = {
  NAS100: "US100", US100: "US100", USTEC: "US100", NQ: "US100", NQ1: "US100",
  SPX500: "US500", US500: "US500", SPX: "US500", ES: "US500", ES1: "US500",
  US30: "US30", DJ30: "US30", DJI: "US30", YM: "US30", YM1: "US30",
  GOLD: "XAUUSD", XAU: "XAUUSD", XAUUSD: "XAUUSD",
  SILVER: "XAGUSD", XAG: "XAGUSD", XAGUSD: "XAGUSD",
  BTC: "BTCUSD", BTCUSD: "BTCUSD", BTCUSDT: "BTCUSD",
  ETH: "ETHUSD", ETHUSD: "ETHUSD", ETHUSDT: "ETHUSD",
  WTI: "CL1", USOIL: "CL1", CL: "CL1", CL1: "CL1", XTIUSD: "CL1",
  BRENT: "BZ1", UKOIL: "BZ1", BZ: "BZ1", BZ1: "BZ1", XBRUSD: "BZ1",
  COPPER: "HG1", HG: "HG1", HG1: "HG1", XCUUSD: "HG1",
  PLATINUM: "XPTUSD", XPT: "XPTUSD", XPTUSD: "XPTUSD"
}

export function normalizeJournalSymbolToDeskId(symbol: string): string {
  const upper = (symbol ?? "").trim().toUpperCase()
  const noYahoo = upper.endsWith("=F") ? upper.slice(0, -2) : upper
  const noSuffix = noYahoo.replace(/\.(R|M)$/, "")
  const compact = noSuffix.replace(/[/.!=]/g, "")
  const mapped = JOURNAL_SYMBOL_ALIASES[compact]
  if (mapped) return mapped
  if (compact.endsWith("M") && compact.length > 1) {
    const trimmed = compact.slice(0, -1)
    const trimmedMapped = JOURNAL_SYMBOL_ALIASES[trimmed]
    if (trimmedMapped) return trimmedMapped
    if (compact.length > 4) return trimmed
  }
  return compact
}

function normalizeTradeDirection(raw: string | null | undefined): TradeDirection {
  const s = (raw ?? "").trim().toLowerCase()
  return s === "short" || s === "sell" || s === "bear" || s === "bearish" ? "short" : "long"
}

function resolveClosedTradeR(trade: DeskJournalTrade): number | null {
  if (typeof trade.rMultiple === "number" && Number.isFinite(trade.rMultiple)) return trade.rMultiple
  if (typeof trade.entryPrice !== "number" || !Number.isFinite(trade.entryPrice)) return null
  const r = computeRMultiple({
    direction: normalizeTradeDirection(trade.direction),
    entryPrice: trade.entryPrice,
    stopLoss: trade.stopLoss ?? null,
    exitPrice: trade.exitPrice ?? null,
    riskAmount: trade.riskAmount ?? null,
    netPnl: trade.netPnl ?? null
  })
  return r !== null && Number.isFinite(r) ? r : null
}

function resolveOpenRiskLeg(trade: DeskJournalTrade, deskId: string): PodShopOpenRiskLeg | null {
  const dirRaw = (trade.direction ?? "").trim().toLowerCase()
  const direction: "LONG" | "SHORT" =
    dirRaw === "short" || dirRaw === "sell" || dirRaw === "bear" || dirRaw === "bearish" ? "SHORT" : "LONG"
  const entry = finiteOrNull(trade.entryPrice)
  const currentStop = finiteOrNull(trade.stopLoss) ?? finiteOrNull(trade.initialStopLoss)
  const initialStop = finiteOrNull(trade.initialStopLoss)
  let liveStopRiskR = 1
  if (entry !== null && currentStop !== null) {
    const onProfitSide = direction === "LONG" ? currentStop > entry : currentStop < entry
    if (onProfitSide) {
      liveStopRiskR = 0
    } else if (initialStop !== null) {
      const initialDist = Math.abs(entry - initialStop)
      liveStopRiskR = initialDist > 0 ? Math.abs(entry - currentStop) / initialDist : 1
    }
  }
  return { symbol: deskId, direction, liveStopRiskR: round4(liveStopRiskR) }
}

function resolveOpenMtmR(trade: DeskJournalTrade, livePrice: number): number | null {
  const entry = finiteOrNull(trade.entryPrice)
  if (entry === null) return null
  const riskStop = finiteOrNull(trade.initialStopLoss) ?? finiteOrNull(trade.stopLoss)
  if (riskStop === null) return null
  const denom = Math.abs(entry - riskStop)
  if (!Number.isFinite(denom) || denom <= 0) return null
  const dirRaw = (trade.direction ?? "").trim().toLowerCase()
  const isShort = dirRaw === "short" || dirRaw === "sell" || dirRaw === "bear" || dirRaw === "bearish"
  return (isShort ? entry - livePrice : livePrice - entry) / denom
}

export interface DeskJournalRiskMeta {
  readonly tradingDayStartUtc: string
  readonly closedToday: number
  readonly openCount: number
  readonly unpricedOpen: string[]
  readonly correlationSource: "DEFAULT"
}

export interface DeskJournalRiskInputs {
  readonly input: PodShopCircuitBreakerInput
  readonly meta: DeskJournalRiskMeta
}

export function buildJournalRiskInputs(
  trades: readonly DeskJournalTrade[],
  livePriceByDeskId: Readonly<Record<string, number>>,
  now: Date
): DeskJournalRiskInputs {
  const dayStart = deskTradingDayStartUtc("NY17", now)
  const dayEnd = deskTradingDayStartUtc("NY17", new Date(dayStart.getTime() + NY_DAY_ROLL_HOUR_MS))
  const startMs = dayStart.getTime()
  const endMs = dayEnd.getTime()
  const closedTodayRows: { readonly closedMs: number; readonly r: number | null }[] = []
  const openTrades: DeskJournalTrade[] = []
  for (const trade of trades) {
    const closedAt = trade.closedAt
    if (closedAt === null || closedAt === undefined || closedAt === "") {
      openTrades.push(trade)
      continue
    }
    const closedMs = Date.parse(closedAt)
    if (!Number.isFinite(closedMs) || closedMs < startMs || closedMs >= endMs) continue
    closedTodayRows.push({ closedMs, r: resolveClosedTradeR(trade) })
  }
  closedTodayRows.sort((a, b) => a.closedMs - b.closedMs)
  let realized = 0
  let cumulative = 0
  let peak = 0
  let streak = 0
  for (const row of closedTodayRows) {
    if (row.r === null) continue
    realized += row.r
    cumulative += row.r
    if (cumulative > peak) peak = cumulative
    streak = row.r < 0 ? streak + 1 : 0
  }
  let unrealizedMtmR = 0
  const openLegs: PodShopOpenRiskLeg[] = []
  const unpricedOpen: string[] = []
  for (const trade of openTrades) {
    const deskId = normalizeJournalSymbolToDeskId(trade.symbol)
    const rawPrice = livePriceByDeskId[deskId]
    const livePrice = typeof rawPrice === "number" && Number.isFinite(rawPrice) ? rawPrice : null
    if (livePrice === null) {
      const label = (trade.symbol ?? "").trim() || deskId
      if (!unpricedOpen.includes(label)) unpricedOpen.push(label)
    } else {
      const mtm = resolveOpenMtmR(trade, livePrice)
      if (mtm !== null) unrealizedMtmR += mtm
    }
    const leg = resolveOpenRiskLeg(trade, deskId)
    if (leg) openLegs.push(leg)
  }
  return {
    input: {
      realizedRToday: round4(realized),
      unrealizedMtmR: round4(unrealizedMtmR),
      peakRToday: round4(peak),
      consecutiveLosses: streak,
      openLegs
    },
    meta: {
      tradingDayStartUtc: dayStart.toISOString(),
      closedToday: closedTodayRows.length,
      openCount: openTrades.length,
      unpricedOpen,
      correlationSource: "DEFAULT"
    }
  }
}

export function resolveDeskTradeR(trade: DeskJournalTrade): number | null {
  return resolveClosedTradeR(trade)
}

export type DeskSizeUnit = "oz" | "lb" | "bbl" | "usd_per_point" | "coin" | "base_ccy"

export interface DeskSizingInput {
  readonly deskId: string
  readonly group: WatchDeskGroup
  readonly price: number | null
  readonly direction: "LONG" | "SHORT" | null
  readonly invalidationLevel: number | null
  readonly atr14: number | null
  readonly sigma1dPct: number | null
  readonly equityUsd: number | null
  readonly riskPct: number | null
  readonly sizeScalar: number
  readonly spotPrices: Readonly<Record<string, number>>
}

export interface DeskSizing {
  readonly stopSource: "SWING_INVALIDATION" | "ATR_1_5X"
  readonly direction: "LONG" | "SHORT" | null
  readonly stopPrice: number | null
  readonly stopDistancePrice: number
  readonly stopDistancePct: number
  readonly stopDistanceSigma: number | null
  readonly riskUsd: number
  readonly units: number
  readonly sizeUnit: DeskSizeUnit
  readonly lots: number | null
  readonly lotSize: number | null
  readonly notionalUsd: number
  readonly leverage: number
}

export type DeskSizingUnavailableReason = "NO_PRICE" | "NO_STOP" | "NO_EQUITY" | "SIZE_ZERO"

export type DeskSizingResult =
  | { readonly ok: true; readonly sizing: DeskSizing }
  | { readonly ok: false; readonly reason: DeskSizingUnavailableReason }

const DESK_STOP_ATR_MULTIPLE = 1.5
const DESK_STANDARD_LOTS: Readonly<Record<string, number>> = { XAUUSD: 100, XAGUSD: 5_000 }

function positiveOrNull(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null
}

function deskSizeUnit(deskId: string, group: WatchDeskGroup): DeskSizeUnit {
  if (group === "FX" && deskId !== "DXY") return "base_ccy"
  if (group === "FX_CROSS") return "base_ccy"
  if (group === "METALS") return deskId === "HG1" ? "lb" : "oz"
  if (group === "ENERGY") return "bbl"
  if (group === "CRYPTO") return "coin"
  return "usd_per_point"
}

export function buildDeskSizing(input: DeskSizingInput): DeskSizingResult {
  const price = positiveOrNull(input.price)
  if (price === null) return { ok: false, reason: "NO_PRICE" }
  const equity = positiveOrNull(input.equityUsd)
  const riskPct = positiveOrNull(input.riskPct)
  if (equity === null || riskPct === null) return { ok: false, reason: "NO_EQUITY" }
  if (!(input.sizeScalar > 0)) return { ok: false, reason: "SIZE_ZERO" }

  const invalidation = positiveOrNull(input.invalidationLevel)
  const swingStopValid =
    invalidation !== null &&
    ((input.direction === "LONG" && invalidation < price) ||
      (input.direction === "SHORT" && invalidation > price))
  const atr = positiveOrNull(input.atr14)
  let stopSource: DeskSizing["stopSource"]
  let stopDistancePrice: number
  if (swingStopValid) {
    stopSource = "SWING_INVALIDATION"
    stopDistancePrice = Math.abs(price - invalidation)
  } else if (atr !== null) {
    stopSource = "ATR_1_5X"
    stopDistancePrice = atr * DESK_STOP_ATR_MULTIPLE
  } else {
    return { ok: false, reason: "NO_STOP" }
  }
  const stopPrice =
    input.direction === "LONG"
      ? price - stopDistancePrice
      : input.direction === "SHORT"
        ? price + stopDistancePrice
        : null
  const stopDistancePct = (stopDistancePrice / price) * 100
  const sigma = positiveOrNull(input.sigma1dPct)
  const riskUsd = equity * (riskPct / 100) * input.sizeScalar
  const sizeUnit = deskSizeUnit(input.deskId, input.group)

  let units: number
  let notionalUsd: number
  let lotSize: number | null = DESK_STANDARD_LOTS[input.deskId] ?? null
  if (sizeUnit === "base_ccy") {
    const fx = computeFxNotionalAndUnits({
      symbol: input.deskId,
      entryPrice: price,
      stopDistancePrice,
      riskUsd,
      contractMultiplier: 100_000,
      spotPriceMap: input.spotPrices
    })
    units = fx.units
    notionalUsd = fx.notionalUsd
    lotSize = 100_000
  } else {
    units = riskUsd / stopDistancePrice
    notionalUsd = units * price
  }
  return {
    ok: true,
    sizing: {
      stopSource,
      direction: input.direction,
      stopPrice: stopPrice === null ? null : round4(stopPrice),
      stopDistancePrice,
      stopDistancePct: round4(stopDistancePct),
      stopDistanceSigma: sigma === null ? null : round4(stopDistancePct / sigma),
      riskUsd: Number(riskUsd.toFixed(2)),
      units: round4(units),
      sizeUnit,
      lots: lotSize === null ? null : round4(units / lotSize),
      lotSize,
      notionalUsd: Number(notionalUsd.toFixed(2)),
      leverage: round4(notionalUsd / equity)
    }
  }
}

export interface DeskTradeSnapshotInput {
  readonly deskId: string
  readonly capturedAt: Date
  readonly live: WatchDeskLiveInstrument | null
  readonly verdict: DeskCardVerdict | null
  readonly swing: DeskSwingView | null
  readonly riskGate: string | null
  readonly minutesToNextEvent: number | null
}

export function buildDeskTradeSnapshot(input: DeskTradeSnapshotInput): TradeDeskSnapshot {
  const { live, verdict, swing } = input
  return {
    v: 1,
    deskId: input.deskId,
    capturedAt: input.capturedAt.toISOString(),
    source: verdict ? "TERMINAL_DESK" : "SERVER_TAPE",
    tone: verdict?.tone ?? null,
    reasonCodes: verdict ? verdict.reasons.map((r) => r.code) : [],
    sizeScalar: finiteOrNull(verdict?.sizeScalar),
    swingBucket: swing?.bucket ?? null,
    swingDirection: swing?.direction ?? null,
    riskGate: input.riskGate,
    minutesToNextEvent: finiteOrNull(input.minutesToNextEvent),
    price: finiteOrNull(live?.price),
    priceSource: live?.priceSource ?? null,
    changeSigma: finiteOrNull(live?.changeSigma),
    rangeUsedPct: finiteOrNull(live?.rangeUsedPct),
    rangeBucket: live?.rangeBucket ?? null,
    openLocation: live?.openLocation ?? null,
    liveStatus: [...(live?.status ?? [])]
  }
}

export interface DeskLedgerRow {
  readonly r: number
  readonly direction: string | null
  readonly snapshot: TradeDeskSnapshot | null
}

const DESK_LEDGER_MIN_N = 20
const DESK_LEDGER_RANGE_KEYS = ["<p20", "p20-50", "p50-80", "p80-95", ">p95", "UNKNOWN"] as const

function wilson95(wins: number, n: number): { p: number; lo: number; hi: number } {
  const z = 1.96
  const p = wins / n
  const denom = 1 + (z * z) / n
  const center = (p + (z * z) / (2 * n)) / denom
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / denom
  return { p: round4(p), lo: round4(Math.max(0, center - half)), hi: round4(Math.min(1, center + half)) }
}

function ledgerCell(key: string, rs: readonly number[]): WatchDeskLedgerCell {
  const n = rs.length
  const wins = rs.filter((r) => r > 0).length
  const sumR = rs.reduce((acc, r) => acc + r, 0)
  if (n === 0) {
    return { key, n, wins, winRate: null, winRateLo: null, winRateHi: null, avgR: null, avgRLo: null, avgRHi: null, sumR: 0 }
  }
  const wr = wilson95(wins, n)
  const mean = sumR / n
  let avgRLo: number | null = null
  let avgRHi: number | null = null
  if (n >= 2) {
    const variance = rs.reduce((acc, r) => acc + (r - mean) ** 2, 0) / (n - 1)
    const half = 1.96 * Math.sqrt(variance / n)
    avgRLo = round4(mean - half)
    avgRHi = round4(mean + half)
  }
  return {
    key, n, wins, winRate: wr.p, winRateLo: wr.lo, winRateHi: wr.hi,
    avgR: round4(mean), avgRLo, avgRHi, sumR: round4(sumR)
  }
}

function groupLedger(
  rows: readonly DeskLedgerRow[],
  keys: readonly string[],
  keyOf: (row: DeskLedgerRow) => string
): WatchDeskLedgerCell[] {
  const buckets: Record<string, number[]> = {}
  for (const key of keys) buckets[key] = []
  for (const row of rows) buckets[keyOf(row)]?.push(row.r)
  return keys.map((key) => ledgerCell(key, buckets[key] ?? []))
}

function stretchKey(row: DeskLedgerRow): string {
  const sigma = row.snapshot?.changeSigma
  if (typeof sigma !== "number" || !Number.isFinite(sigma)) return "UNKNOWN"
  if (Math.abs(sigma) < 1.5) return "NOT_STRETCHED"
  const short = normalizeTradeDirection(row.direction) === "short"
  return (sigma > 0) !== short ? "STRETCHED_WITH" : "STRETCHED_AGAINST"
}

function eventKey(row: DeskLedgerRow): string {
  const minutes = row.snapshot?.minutesToNextEvent
  if (typeof minutes !== "number" || !Number.isFinite(minutes)) return "UNKNOWN"
  return minutes >= -15 && minutes <= 60 ? "WITHIN_60M" : "CLEAR"
}

export function aggregateDeskLedger(rows: readonly DeskLedgerRow[], asOf: Date): WatchDeskLedgerResponse {
  return {
    asOfUtc: asOf.toISOString(),
    totalClosed: rows.length,
    withSnapshot: rows.filter((row) => row.snapshot !== null).length,
    byTone: groupLedger(rows, ["GO", "CAUTION", "STOP", "OFF", "UNKNOWN"], (row) => row.snapshot?.tone ?? "UNKNOWN"),
    byStretch: groupLedger(rows, ["STRETCHED_WITH", "STRETCHED_AGAINST", "NOT_STRETCHED", "UNKNOWN"], stretchKey),
    byRangeBucket: groupLedger(rows, DESK_LEDGER_RANGE_KEYS, (row) => {
      const bucket = row.snapshot?.rangeBucket ?? "UNKNOWN"
      return (DESK_LEDGER_RANGE_KEYS as readonly string[]).includes(bucket) ? bucket : "UNKNOWN"
    }),
    byEventProximity: groupLedger(rows, ["WITHIN_60M", "CLEAR", "UNKNOWN"], eventKey),
    minNForInference: DESK_LEDGER_MIN_N
  }
}
