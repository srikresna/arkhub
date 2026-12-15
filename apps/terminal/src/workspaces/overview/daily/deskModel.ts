import {
  buildDeskCardVerdict,
  buildDeskSizing,
  normalizeJournalSymbolToDeskId,
  buildJournalRiskInputs,
  computePodShopDailyCircuitBreaker,
  formatMinutesDuration,
  getKillzoneSessionAndWeekday,
  getKillzoneSnapshot,
  type DeskJournalRiskMeta,
  type DeskJournalTrade,
  type DeskSizeUnit,
  type DeskSizingResult,
  type DeskSizingUnavailableReason,
  type DeskSwingView,
  type KillzoneSessionId,
  type PodShopCircuitBreakerResult,
  type PodShopRiskGate,
  type WatchDeskContextInstrument,
  type WatchDeskGroup,
  type WatchDeskLevel,
  type WatchDeskLevelTakeCell,
  type WatchDeskLiveInstrument,
  type WatchDeskOpenLocation,
  type WatchDeskProbability,
  type WatchIntradayDailyState,
  type WatchIntradayFeedHealth
} from "@phark/shared"

type ForcedFlowInput = NonNullable<WatchIntradayDailyState["forcedFlows"]>[number]

const WIB_TIME_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23"
})

const WIB_DATE_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Jakarta",
  day: "2-digit",
  month: "2-digit"
})

const WIB_LONG_DATE_ID = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  weekday: "long",
  day: "2-digit",
  month: "short",
  year: "numeric"
})

const WIB_LONG_DATE_EN = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Jakarta",
  weekday: "long",
  day: "2-digit",
  month: "short",
  year: "numeric"
})

export const CURRENCY_STRENGTH_CODES = ["USD", "EUR", "GBP", "JPY", "AUD", "CAD", "CHF", "NZD"] as const
export const INDEX_QUAD_KEYS = ["ES", "NQ", "RTY", "RSP"] as const
export const DESK_GROUP_TABS: readonly {
  readonly id: "ALL" | WatchDeskGroup
  readonly idLabel: string
  readonly enLabel: string
}[] = [
  { id: "ALL", idLabel: "Semua", enLabel: "All" },
  { id: "METALS", idLabel: "Logam", enLabel: "Metals" },
  { id: "ENERGY", idLabel: "Energi", enLabel: "Energy" },
  { id: "INDICES", idLabel: "Indeks", enLabel: "Indices" },
  { id: "CRYPTO", idLabel: "Kripto", enLabel: "Crypto" },
  { id: "FX", idLabel: "FX", enLabel: "FX" },
  { id: "FX_CROSS", idLabel: "Cross", enLabel: "Crosses" }
]

export type DeskGroupTabId = (typeof DESK_GROUP_TABS)[number]["id"]

const DESK_TO_TERMINAL_SYMBOL: Readonly<Record<string, string>> = { US100: "NQ1", US500: "ES1", US30: "YM1" }

export function deskIdToTerminalSymbol(deskId: string): string {
  return DESK_TO_TERMINAL_SYMBOL[deskId] ?? deskId
}

export function selectFocusDeskIds(
  orderedDeskIds: readonly string[],
  watchlistSymbols: readonly string[],
  openTradeSymbols: readonly string[]
): string[] {
  const wanted = new Set<string>()
  for (const symbol of [...watchlistSymbols, ...openTradeSymbols]) {
    wanted.add(normalizeJournalSymbolToDeskId(symbol))
  }
  return orderedDeskIds.filter((id) => wanted.has(id))
}

export type DeskBoardSortKey = "status" | "changeSigma" | "rangeUsed"

const TONE_SORT_RANK: Readonly<Record<"GO" | "CAUTION" | "STOP" | "OFF", number>> = {
  GO: 0,
  CAUTION: 1,
  STOP: 2,
  OFF: 3
}

export function sortDeskBoardModels(
  models: readonly DeskCardModel[],
  key: DeskBoardSortKey
): DeskCardModel[] {
  const indexed = models.map((model, index) => ({ model, index }))
  const magnitude = (value: number | null | undefined) =>
    typeof value === "number" && Number.isFinite(value) ? Math.abs(value) : -1
  indexed.sort((a, b) => {
    let diff = 0
    if (key === "status") diff = TONE_SORT_RANK[a.model.verdict.tone] - TONE_SORT_RANK[b.model.verdict.tone]
    else if (key === "changeSigma") diff = magnitude(b.model.live?.changeSigma) - magnitude(a.model.live?.changeSigma)
    else diff = magnitude(b.model.live?.rangeUsedPct) - magnitude(a.model.live?.rangeUsedPct)
    return diff !== 0 ? diff : a.index - b.index
  })
  return indexed.map((item) => item.model)
}

const SIZE_UNIT_LABEL: Readonly<Record<DeskSizeUnit, readonly [string, string]>> = {
  oz: ["oz", "oz"],
  lb: ["lb", "lb"],
  bbl: ["barel", "bbl"],
  usd_per_point: ["$/poin", "$/pt"],
  coin: ["koin", "coins"],
  base_ccy: ["unit", "units"]
}

export function formatDeskSizeUnit(unit: DeskSizeUnit, isId: boolean): string {
  const label = SIZE_UNIT_LABEL[unit]
  return isId ? label[0] : label[1]
}

const SIZING_REASON_TEXT: Readonly<Record<DeskSizingUnavailableReason | "GATE_PENDING", readonly [string, string]>> = {
  NO_PRICE: ["harga live belum ada", "no live price yet"],
  NO_STOP: ["belum ada stop (tanpa invalidasi swing dan ATR)", "no stop (no swing invalidation and no ATR)"],
  NO_EQUITY: ["isi ekuitas dan risiko % di header", "enter equity and risk % in the header"],
  SIZE_ZERO: ["ukuran 0× (STOP/diveto/gate kunci)", "size 0× (STOP/vetoed/locked gate)"],
  GATE_PENDING: ["gate risiko jurnal belum termuat", "journal risk gate not loaded yet"]
}

export function formatSizingUnavailable(reason: DeskSizingUnavailableReason | "GATE_PENDING", isId: boolean): string {
  const text = SIZING_REASON_TEXT[reason]
  return isId ? text[0] : text[1]
}

export interface DeskSizingSettings {
  readonly equityUsd: number | null
  readonly riskPct: number | null
}

export const DESK_EQUITY_STORAGE_KEY = "phark_watch_sizing_equity_usd"
export const DESK_RISK_STORAGE_KEY = "phark_watch_sizing_risk_pct"

function readPositiveStorage(key: string): number | null {
  try {
    if (typeof window === "undefined") return null
    const n = Number(window.localStorage.getItem(key))
    return Number.isFinite(n) && n > 0 ? n : null
  } catch {
    return null
  }
}

export function readStoredDeskSizingSettings(): DeskSizingSettings {
  return { equityUsd: readPositiveStorage(DESK_EQUITY_STORAGE_KEY), riskPct: readPositiveStorage(DESK_RISK_STORAGE_KEY) }
}

export function writeStoredDeskSizingSetting(key: string, value: number | null): void {
  try {
    if (typeof window === "undefined") return
    if (value === null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, String(value))
  } catch {
    return
  }
}

export function latestJournalEquity(
  trades: readonly { readonly accountEquityAtEntry?: number | null; readonly openedAt?: string | null }[]
): number | null {
  let best: { readonly equity: number; readonly ts: number } | null = null
  for (const trade of trades) {
    const equity = trade.accountEquityAtEntry
    if (typeof equity !== "number" || !Number.isFinite(equity) || equity <= 0) continue
    const ts = trade.openedAt ? Date.parse(trade.openedAt) : Number.NEGATIVE_INFINITY
    if (!best || ts > best.ts) best = { equity, ts }
  }
  return best?.equity ?? null
}

export const OVERVIEW_MODE_STORAGE_KEY = "phark_watch_overview_mode_v1"
export type OverviewHorizonMode = "swing" | "daily"

export function readStoredOverviewMode(): OverviewHorizonMode {
  try {
    if (typeof window === "undefined") return "swing"
    return window.localStorage.getItem(OVERVIEW_MODE_STORAGE_KEY) === "daily" ? "daily" : "swing"
  } catch {
    return "swing"
  }
}

export function writeStoredOverviewMode(mode: OverviewHorizonMode): void {
  try {
    if (typeof window === "undefined") return
    window.localStorage.setItem(OVERVIEW_MODE_STORAGE_KEY, mode)
  } catch {
    return
  }
}

const RISK_REASON_TEXT: Readonly<Record<string, readonly [string, string]>> = {
  DAILY_DD_LOCKOUT_2R: ["Drawdown harian mencapai -2R, trading dikunci", "Daily drawdown reached -2R, trading locked"],
  TOTAL_STRESS_LOCKOUT_3_5R: ["Tekanan total mencapai 3,5R, trading dikunci", "Total stress reached 3.5R, trading locked"],
  THREE_CONSECUTIVE_LOSSES: ["3 kerugian beruntun hari ini", "3 consecutive losses today"],
  DAILY_DD_HALF_1_5R: ["Drawdown harian -1,5R, ukuran setengah", "Daily drawdown -1.5R, half size"],
  TOTAL_STRESS_HALF_2_5R: ["Tekanan total mencapai 2,5R, ukuran setengah", "Total stress reached 2.5R, half size"],
  TWO_CONSECUTIVE_LOSSES: ["2 kerugian beruntun hari ini", "2 consecutive losses today"],
  MEUCCI_NEFF_CONCENTRATED: ["Posisi terbuka terlalu terkonsentrasi", "Open positions are too concentrated"],
  TRAILING_PROFIT_GIVEBACK: ["Profit hari ini ditarik mundur cukup jauh", "Today's profit gave back too much"]
}

const OPEN_LOCATION_LABEL: Readonly<Record<WatchDeskOpenLocation, readonly [string, string]>> = {
  ABOVE_PDH: ["di atas PDH kemarin", "above prior day high"],
  UPPER_HALF: ["separuh atas range kemarin", "upper half of prior day range"],
  LOWER_HALF: ["separuh bawah range kemarin", "lower half of prior day range"],
  BELOW_PDL: ["di bawah PDL kemarin", "below prior day low"]
}

export function formatFixedNumber(value: number | null | undefined, decimals: number): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—"
  return value.toFixed(decimals)
}

export function formatSignedNumber(value: number | null | undefined, decimals: number): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—"
  const rounded = Number(value.toFixed(decimals))
  if (Object.is(rounded, -0) || rounded === 0) return (0).toFixed(decimals)
  return `${rounded > 0 ? "+" : ""}${rounded.toFixed(decimals)}`
}

export function formatSignedPct(value: number | null | undefined, decimals = 2): string {
  const text = formatSignedNumber(value, decimals)
  return text === "—" ? "—" : `${text}%`
}

export function formatSignedSigma(value: number | null | undefined, decimals = 2): string {
  const text = formatSignedNumber(value, decimals)
  return text === "—" ? "—" : `${text}σ`
}

export function formatSigmaDistance(value: number | null | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—"
  return `${Math.abs(value).toFixed(2)}σ`
}

export function formatAgeSec(seconds: number | null | undefined, isId: boolean): string {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds < 0) return "—"
  const total = Math.round(seconds)
  if (total < 120) return `${total}s`
  return formatMinutesDuration(Math.round(total / 60), isId ? "id" : "en")
}

export function formatAgeFromIso(iso: string | null | undefined, now: Date, isId: boolean): string {
  if (!iso) return "—"
  const ts = Date.parse(iso)
  if (!Number.isFinite(ts)) return "—"
  const minutes = Math.max(0, Math.round((now.getTime() - ts) / 60_000))
  return formatMinutesDuration(minutes, isId ? "id" : "en")
}

export function formatWibTime(timestampMs: number): string {
  if (!Number.isFinite(timestampMs)) return "—"
  return WIB_TIME_FORMATTER.format(new Date(timestampMs))
}

export function formatWibDate(timestampMs: number): string {
  if (!Number.isFinite(timestampMs)) return "—"
  return WIB_DATE_FORMATTER.format(new Date(timestampMs))
}

export function formatDeskPrice(value: number | null | undefined, decimals: number): string {
  return formatFixedNumber(value, decimals)
}

export function formatDeskProbability(probability: WatchDeskProbability | null | undefined): string {
  if (!probability || !Number.isFinite(probability.p)) return "—"
  const pct = (value: number) => `${Math.round(value * 100)}%`
  return `${pct(probability.p)} (${pct(probability.lo)}-${pct(probability.hi)})`
}

export function formatOpenLocation(location: WatchDeskOpenLocation, isId: boolean): string {
  const hit = OPEN_LOCATION_LABEL[location]
  return hit ? (isId ? hit[0] : hit[1]) : location
}

export function localizeKillzoneSession(sessionId: KillzoneSessionId, isId: boolean): string {
  if (sessionId === "asian") return isId ? "Asia" : "Asian"
  if (sessionId === "london") return "London"
  if (sessionId === "ny_am") return "NY AM"
  return "NY PM"
}

export function formatDeskVerdictTone(tone: "GO" | "CAUTION" | "STOP" | "OFF", isId: boolean): string {
  if (tone === "GO") return isId ? "SIAP" : "READY"
  if (tone === "CAUTION") return isId ? "HATI-HATI" : "CAUTION"
  if (tone === "STOP") return "STOP"
  return "OFF"
}

export function formatEventCountdown(minutesUntil: number, isId: boolean): string {
  if (!Number.isFinite(minutesUntil)) return "—"
  const rounded = Math.round(minutesUntil)
  if (rounded > 0) return `T-${formatMinutesDuration(rounded, isId ? "id" : "en")}`
  if (rounded === 0) return isId ? "sekarang" : "now"
  const elapsed = formatMinutesDuration(Math.abs(rounded), isId ? "id" : "en")
  return isId ? `lewat ${elapsed}` : `${elapsed} ago`
}

export function formatRiskGateReason(code: string, isId: boolean): string {
  const hit = RISK_REASON_TEXT[code.trim().toUpperCase()]
  if (hit) return isId ? hit[0] : hit[1]
  return code.trim().replace(/_/g, " ").toLowerCase() || "—"
}

export function formatRiskGateLabel(gate: PodShopRiskGate, isId: boolean): string {
  if (gate === "LOCKOUT") return isId ? "Kunci trading" : "Trading locked"
  if (gate === "HALF_SIZE") return isId ? "Ukuran setengah" : "Half size"
  return isId ? "Ukuran penuh" : "Full size"
}

export function riskGateVariant(gate: PodShopRiskGate): "profit" | "warn" | "loss" {
  if (gate === "LOCKOUT") return "loss"
  if (gate === "HALF_SIZE") return "warn"
  return "profit"
}

export interface DeskKillzoneSummary {
  readonly dateLabel: string
  readonly timeLabel: string
  readonly activeSessionId: KillzoneSessionId
  readonly activeSessionLabel: string
  readonly inSessionWindow: boolean
  readonly isWeekendClosed: boolean
  readonly nextSessionLabel: string | null
  readonly nextSessionCountdown: string
}

export function buildDeskKillzoneSummary(now: Date, isId: boolean): DeskKillzoneSummary {
  const snapshot = getKillzoneSnapshot(now)
  const nextSession =
    snapshot.events
      .filter((event) => event.category === "session" && event.status === "upcoming")
      .sort((a, b) => a.minutesUntilStart - b.minutesUntilStart)[0] ?? null
  return {
    dateLabel: (isId ? WIB_LONG_DATE_ID : WIB_LONG_DATE_EN).format(now),
    timeLabel: snapshot.wibTimeLabel,
    activeSessionId: snapshot.activeSession,
    activeSessionLabel: localizeKillzoneSession(snapshot.activeSession, isId),
    inSessionWindow: snapshot.activeEvents.some((event) => event.category === "session"),
    isWeekendClosed: snapshot.isWeekendClosed,
    nextSessionLabel: nextSession ? localizeKillzoneSession(nextSession.session, isId) : null,
    nextSessionCountdown: nextSession
      ? formatMinutesDuration(nextSession.minutesUntilStart, isId ? "id" : "en")
      : "—"
  }
}

export function shouldFetchNextMarketWeek(now: Date): boolean {
  const snapshot = getKillzoneSnapshot(now)
  const { nyWeekday } = getKillzoneSessionAndWeekday(now)
  if (snapshot.isWeekendClosed) return true
  if (nyWeekday === "Fri" || nyWeekday === "Sat" || nyWeekday === "Sun") return true
  if (nyWeekday === "Thu" && snapshot.nyMinutesOfDay >= 17 * 60) return true
  return false
}

export interface DeskFeedSummary {
  readonly live: number
  readonly stale: number
  readonly closed: number
  readonly other: number
  readonly total: number
}

export function summarizeDeskFeeds(feeds: readonly WatchIntradayFeedHealth[]): DeskFeedSummary {
  let live = 0
  let stale = 0
  let closed = 0
  let other = 0
  for (const feed of feeds) {
    if (feed.status === "LIVE") live += 1
    else if (feed.status === "STALE") stale += 1
    else if (feed.status === "CLOSED") closed += 1
    else other += 1
  }
  return { live, stale, closed, other, total: feeds.length }
}

export interface DeskRiskView {
  readonly breaker: PodShopCircuitBreakerResult
  readonly meta: DeskJournalRiskMeta
  readonly realizedRToday: number
  readonly openCount: number
}

export function buildDeskRiskView(
  trades: readonly DeskJournalTrade[],
  livePriceByDeskId: Readonly<Record<string, number>>,
  now: Date
): DeskRiskView {
  const built = buildJournalRiskInputs(trades, livePriceByDeskId, now)
  const breaker = computePodShopDailyCircuitBreaker(built.input)
  return {
    breaker,
    meta: built.meta,
    realizedRToday: built.input.realizedRToday,
    openCount: built.meta.openCount
  }
}

export function resolveDeskCfdOffset(
  cfdOffsets: Readonly<Record<string, number>> | null | undefined,
  deskId: string
): number | null {
  if (!cfdOffsets) return null
  const target = deskId.trim().toUpperCase()
  for (const [key, value] of Object.entries(cfdOffsets)) {
    if (key.trim().toUpperCase() !== target) continue
    if (typeof value === "number" && Number.isFinite(value)) return value
  }
  return null
}

export function applyDeskCfdOffset(price: number | null, offset: number | null): number | null {
  if (typeof price !== "number" || !Number.isFinite(price)) return null
  return offset !== null ? price + offset : price
}

export function parseCfdOffsetInput(
  raw: string
): { readonly kind: "empty" } | { readonly kind: "invalid" } | { readonly kind: "value"; readonly value: number } {
  const trimmed = raw.trim()
  if (!trimmed) return { kind: "empty" }
  const normalized = trimmed.replace(",", ".")
  const value = Number(normalized)
  if (!Number.isFinite(value) || Math.abs(value) > 1_000_000) return { kind: "invalid" }
  return { kind: "value", value }
}

export function buildNextCfdOffsets(
  current: Readonly<Record<string, number>>,
  deskId: string,
  raw: string
): Record<string, number> | null {
  const parsed = parseCfdOffsetInput(raw)
  if (parsed.kind === "invalid") return null
  const target = deskId.trim().toUpperCase()
  const next: Record<string, number> = {}
  for (const [key, value] of Object.entries(current)) {
    if (key.trim().toUpperCase() !== target) next[key] = value
  }
  if (parsed.kind === "value") next[target] = parsed.value
  return next
}

export interface DeskLevelSelection {
  readonly above: readonly WatchDeskLevel[]
  readonly below: readonly WatchDeskLevel[]
}

export function selectDeskLevels(
  levels: readonly WatchDeskLevel[],
  currentPrice: number | null,
  maxPerSide = 3
): DeskLevelSelection {
  if (typeof currentPrice !== "number" || !Number.isFinite(currentPrice)) {
    return { above: [], below: [] }
  }
  const finite = levels.filter((level) => typeof level.price === "number" && Number.isFinite(level.price))
  const above = finite
    .filter((level) => level.price > currentPrice)
    .sort((a, b) => a.price - b.price || a.id.localeCompare(b.id))
    .slice(0, maxPerSide)
  const below = finite
    .filter((level) => level.price < currentPrice)
    .sort((a, b) => b.price - a.price || a.id.localeCompare(b.id))
    .slice(0, maxPerSide)
  return { above, below }
}

export type DeskRangeBucketTone = "NARROW" | "NORMAL" | "WIDE" | "EXTREME"

export interface DeskRangeUsage {
  readonly usedPct: number
  readonly todayPct: number | null
  readonly expectedPct: number | null
  readonly bucketTone: DeskRangeBucketTone | null
}

export type DeskPriorDayPosition =
  | { readonly kind: "INSIDE"; readonly fraction: number; readonly pdl: number; readonly pdh: number }
  | { readonly kind: "ABOVE" | "BELOW"; readonly distPct: number; readonly pdl: number; readonly pdh: number }

export interface DeskRangeMeters {
  readonly usage: DeskRangeUsage | null
  readonly position: DeskPriorDayPosition | null
}

const BUCKET_TONE: Readonly<Record<string, DeskRangeBucketTone>> = {
  "<p20": "NARROW",
  "p20-50": "NORMAL",
  "p50-80": "NORMAL",
  "p80-95": "WIDE",
  ">p95": "EXTREME"
}

export function buildDeskRangeMeters(
  context: WatchDeskContextInstrument | null,
  live: WatchDeskLiveInstrument | null
): DeskRangeMeters {
  const usedPct = live?.rangeUsedPct
  const usage: DeskRangeUsage | null =
    typeof usedPct === "number" && Number.isFinite(usedPct)
      ? {
          usedPct,
          todayPct: live?.rangePct ?? null,
          expectedPct: context?.expectedRangePct ?? null,
          bucketTone: live?.rangeBucket ? (BUCKET_TONE[live.rangeBucket] ?? null) : null
        }
      : null
  const levelPrice = (id: "PDH" | "PDL") => live?.levels.find((level) => level.id === id)?.price ?? null
  const pdh = levelPrice("PDH") ?? context?.lastHigh ?? null
  const pdl = levelPrice("PDL") ?? context?.lastLow ?? null
  const price = live?.price ?? null
  let position: DeskPriorDayPosition | null = null
  if (price !== null && pdh !== null && pdl !== null && pdh > pdl) {
    if (price > pdh) position = { kind: "ABOVE", distPct: ((price - pdh) / pdh) * 100, pdl, pdh }
    else if (price < pdl) position = { kind: "BELOW", distPct: ((pdl - price) / pdl) * 100, pdl, pdh }
    else position = { kind: "INSIDE", fraction: (price - pdl) / (pdh - pdl), pdl, pdh }
  }
  return { usage, position }
}

const BUCKET_TONE_TEXT: Readonly<Record<DeskRangeBucketTone, readonly [string, string]>> = {
  NARROW: ["lebih sempit dari biasanya", "narrower than usual"],
  NORMAL: ["normal secara historis", "historically normal"],
  WIDE: ["lebar (≥ 80% hari historis)", "wide (≥ 80% of past days)"],
  EXTREME: ["ekstrem (> 95% hari historis)", "extreme (> 95% of past days)"]
}

export function formatRangeBucketTone(tone: DeskRangeBucketTone, isId: boolean): string {
  const text = BUCKET_TONE_TEXT[tone]
  return isId ? text[0] : text[1]
}

export interface DeskCardNextEvent {
  readonly title: string
  readonly impact: "High" | "Medium"
  readonly minutesUntil: number
}

export interface DeskCardProbabilityRow {
  readonly openLocation: WatchDeskOpenLocation
  readonly n: number
  readonly takePdh: WatchDeskProbability | null
  readonly takePdl: WatchDeskProbability | null
  readonly takeBoth: WatchDeskProbability | null
}

export interface DeskCardVerdictView {
  readonly tone: "GO" | "CAUTION" | "STOP" | "OFF"
  readonly alignment: "WITH_SWING" | "AGAINST_SWING" | "INSIDE_NOISE" | "NO_SWING" | "FLAT"
  readonly sizeScalar: number | null
  readonly reasons: readonly { readonly code: string; readonly id: string; readonly en: string }[]
  readonly plan: { readonly id: string; readonly en: string } | null
}

export type DeskCardSizing =
  | DeskSizingResult
  | { readonly ok: false; readonly reason: "GATE_PENDING" }

export interface DeskCardModel {
  readonly sizing: DeskCardSizing
  readonly instrument: WatchDeskContextInstrument
  readonly live: WatchDeskLiveInstrument | null
  readonly verdict: DeskCardVerdictView
  readonly swing: DeskSwingView | null
  readonly nextEvent: DeskCardNextEvent | null
  readonly cfdOffset: number | null
  readonly displayPrice: number | null
  readonly levels: DeskLevelSelection
  readonly probability: DeskCardProbabilityRow | null
  readonly missingLiveReason: string | null
  readonly watchlisted: boolean
}

export interface BuildDeskCardModelInput {
  readonly instrument: WatchDeskContextInstrument
  readonly live: WatchDeskLiveInstrument | null
  readonly swing: DeskSwingView | null
  readonly nextEvent: DeskCardNextEvent | null
  readonly risk: DeskRiskView | null
  readonly cfdOffset: number | null
  readonly isId: boolean
  readonly watchlisted?: boolean
  readonly sizingSettings?: DeskSizingSettings
  readonly spotPrices?: Readonly<Record<string, number>>
}

export function resolveDeskProbability(
  context: WatchDeskContextInstrument,
  live: WatchDeskLiveInstrument | null
): DeskCardProbabilityRow | null {
  const openLocation = live?.openLocation ?? null
  if (!openLocation) return null
  const cell: WatchDeskLevelTakeCell | undefined = context.levelTakeStats?.byOpenLocation?.[openLocation]
  if (!cell || cell.n < 20) return null
  if (!cell.takePdh && !cell.takePdl && !cell.takeBoth) return null
  return {
    openLocation,
    n: cell.n,
    takePdh: openLocation === "ABOVE_PDH" ? null : cell.takePdh,
    takePdl: openLocation === "BELOW_PDL" ? null : cell.takePdl,
    takeBoth: cell.takeBoth
  }
}

export function formatSwingBucket(bucket: string, isId: boolean): string {
  if (bucket === "TOP_LONGS") return isId ? "kandidat long utama" : "top long candidate"
  if (bucket === "TOP_SHORTS") return isId ? "kandidat short utama" : "top short candidate"
  if (bucket === "WAIT_PULLBACK") return isId ? "tunggu pullback" : "wait for pullback"
  if (bucket === "FLAT_VETOED") return isId ? "diveto" : "vetoed"
  return bucket
}

export function buildDeskCardModel(input: BuildDeskCardModelInput): DeskCardModel {
  const { instrument, live, swing, nextEvent, risk, cfdOffset, isId } = input
  const verdict: DeskCardVerdictView = risk
    ? buildDeskCardVerdict({
        live,
        context: instrument,
        swing,
        nextEvent: nextEvent
          ? { title: nextEvent.title, impact: nextEvent.impact, minutesUntil: nextEvent.minutesUntil }
          : null,
        riskGate: risk.breaker.gate,
        riskScalar: risk.breaker.riskScalar
      })
    : {
        tone: "OFF",
        alignment: "NO_SWING",
        sizeScalar: null,
        reasons: [
          {
            code: "RISK_GATE_PENDING",
            id: "Gate risiko jurnal belum termuat",
            en: "Journal risk gate not loaded yet"
          }
        ],
        plan: null
      }
  const sizeScalar = swing ? verdict.sizeScalar : (risk?.breaker.riskScalar ?? null)
  const sizing: DeskCardSizing =
    !risk || sizeScalar === null
      ? { ok: false, reason: "GATE_PENDING" }
      : buildDeskSizing({
          deskId: instrument.deskId,
          group: instrument.group,
          price: live?.price ?? null,
          direction: swing && swing.direction !== "FLAT" ? swing.direction : null,
          invalidationLevel: swing?.invalidationLevel ?? null,
          atr14: instrument.atr14 ?? null,
          sigma1dPct: instrument.sigma1dPct ?? null,
          equityUsd: input.sizingSettings?.equityUsd ?? null,
          riskPct: input.sizingSettings?.riskPct ?? null,
          sizeScalar,
          spotPrices: input.spotPrices ?? {}
        })
  const displayPrice = applyDeskCfdOffset(live?.price ?? null, cfdOffset)
  const levels = selectDeskLevels(live?.levels ?? [], live?.price ?? null)
  const probability = resolveDeskProbability(instrument, live)
  const missingLiveReason = !live
    ? isId
      ? "daemon intraday belum mengirim data instrumen ini"
      : "intraday daemon has not sent data for this instrument"
    : live.price === null
      ? isId
        ? "harga live belum tersedia"
        : "live price not available yet"
      : null
  return {
    sizing,
    instrument,
    live,
    verdict,
    swing,
    nextEvent,
    cfdOffset,
    displayPrice,
    levels,
    probability,
    missingLiveReason,
    watchlisted: Boolean(input.watchlisted)
  }
}

export type { ForcedFlowInput }
