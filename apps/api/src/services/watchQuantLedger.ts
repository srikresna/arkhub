import { Effect } from "effect"
import { eq } from "drizzle-orm"
import { DbService, watchSnapshots } from "@phark/db"
import { ValidationError } from "@phark/shared"

export type WatchQuantLedgerKind = "walkforward" | "events" | "divergence" | "xccy"
export type WatchQuantLedgerFormat = "csv" | "jsonl" | "json"
export type LedgerCell = string | number | boolean | null
export type LedgerRow = Record<string, LedgerCell>

export interface WatchQuantLedgerInput {
  readonly kind: string
  readonly format?: string | null
  readonly symbol?: string | null
  readonly eventType?: string | null
}

export interface WatchQuantLedgerResult {
  readonly kind: WatchQuantLedgerKind
  readonly format: WatchQuantLedgerFormat
  readonly contentType: string
  readonly filename: string
  readonly asOfUtc: string | null
  readonly rowCount: number
  readonly columns: readonly string[]
  readonly rows: readonly LedgerRow[]
  readonly body: string
}

const SNAPSHOT_KEY_BY_KIND: Readonly<Record<WatchQuantLedgerKind, string>> = {
  walkforward: "quant:walkforward_audit",
  events: "quant:event_studies",
  divergence: "quant:inst_retail_divergence",
  xccy: "macro:deep_bundles"
}

const DAILY_WALKFORWARD_COLUMNS: readonly string[] = [
  "ts", "symbol", "emit_mode", "score", "verdict", "fwd_5d_pct", "fwd_20d_pct"
]

const COLUMNS_BY_KIND: Readonly<Record<WatchQuantLedgerKind, readonly string[]>> = {
  walkforward: [
    "symbol", "group", "window", "horizon", "n_obs", "n_signals",
    "effective_independent_bets", "ic", "hit_rate", "mean_ret_pct",
    "gross_sharpe", "net_sharpe_5bp", "net_sharpe_10bp", "net_sharpe_25bp", "low_sample"
  ],
  events: [
    "event_type", "date", "indicator_key", "actual", "consensus", "surprise_z",
    "bucket", "quadrant", "jk_group", "mp_pm_bp", "cbi_pm_bp",
    "xau_d0", "es1_d0", "dxy_d0", "btc_d0"
  ],
  divergence: [
    "as_of", "symbol", "group", "classification", "inst_score", "retail_score",
    "divergence_score", "retail_source", "cot_smart_z", "cme_skew_z",
    "cot_retail_z", "cnn_fg", "etf_z", "okx_funding_ann", "okx_stale_excluded"
  ],
  xccy: [
    "as_of", "contract", "imm_date", "tau", "r_us_pct", "r_eu_pct",
    "spot", "f_actual", "f_cip", "basis_bps", "state"
  ]
}

const asRec = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null

const num = (...vals: unknown[]): number | null => {
  for (const v of vals) if (typeof v === "number" && Number.isFinite(v)) return v
  return null
}

const str = (...vals: unknown[]): string | null => {
  for (const v of vals) if (typeof v === "string" && v.trim().length > 0) return v.trim()
  return null
}

const bool = (...vals: unknown[]): boolean | null => {
  for (const v of vals) if (typeof v === "boolean") return v
  return null
}

function escapeCsvCell(val: LedgerCell | undefined): string {
  if (val === null || val === undefined) return ""
  const s = typeof val === "boolean" ? (val ? "true" : "false") : String(val)
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
}

function formatCsv(columns: readonly string[], rows: readonly LedgerRow[]): string {
  const header = columns.map(escapeCsvCell).join(",")
  const lines = rows.map((row) => columns.map((col) => escapeCsvCell(row[col])).join(","))
  return [header, ...lines].join("\r\n")
}

function mapWalkforwardRow(
  symbol: string | null, group: string | null, window: string | null, horizon: string | null, m: Record<string, unknown>
): LedgerRow {
  return {
    symbol, group, window, horizon,
    n_obs: num(m.n_obs, m.nObs), n_signals: num(m.n_signals, m.nSignals),
    effective_independent_bets: num(m.effective_independent_bets, m.effectiveIndependentBets),
    ic: num(m.ic), hit_rate: num(m.hit_rate, m.hitRate), mean_ret_pct: num(m.mean_ret_pct, m.meanRetPct),
    gross_sharpe: num(m.gross_sharpe, m.grossSharpe),
    net_sharpe_5bp: num(m.net_sharpe_5bp, m.netSharpe5bp),
    net_sharpe_10bp: num(m.net_sharpe_10bp, m.netSharpe10bp),
    net_sharpe_25bp: num(m.net_sharpe_25bp, m.netSharpe25bp),
    low_sample: bool(m.low_sample, m.lowSample)
  }
}

function extractWalkforward(
  payload: Record<string, unknown> | null, symbolFilter: string | null
): { readonly columns: readonly string[]; readonly rows: LedgerRow[] } {
  const defaultCols = COLUMNS_BY_KIND.walkforward
  if (!payload) return { columns: defaultCols, rows: [] }
  const rawLedger = Array.isArray(payload.auditLedgerRows) ? payload.auditLedgerRows
    : Array.isArray(payload.audit_ledger_rows) ? payload.audit_ledger_rows : null
  if (rawLedger && rawLedger.length > 0) {
    const first = asRec(rawLedger[0])
    const isDaily = Boolean(first && (str(first.ts) !== null || str(first.emitMode, first.emit_mode) !== null))
    const out: LedgerRow[] = []
    for (const item of rawLedger) {
      const r = asRec(item)
      if (!r) continue
      const sym = (str(r.symbol) ?? "").toUpperCase()
      if (symbolFilter && sym !== symbolFilter) continue
      out.push(
        isDaily
          ? {
              ts: str(r.ts), symbol: sym || null, emit_mode: str(r.emitMode, r.emit_mode),
              score: num(r.score), verdict: str(r.verdict),
              fwd_5d_pct: num(r.fwd5dPct, r.fwd_5d_pct), fwd_20d_pct: num(r.fwd20dPct, r.fwd_20d_pct)
            }
          : mapWalkforwardRow(sym || null, str(r.group), str(r.window), str(r.horizon), r)
      )
    }
    return { columns: isDaily ? DAILY_WALKFORWARD_COLUMNS : defaultCols, rows: out }
  }

  const assetsObj = asRec(payload.assets)
  const hasAssets = Boolean(assetsObj && Object.keys(assetsObj).length > 0)
  const sourceObj = hasAssets ? assetsObj : asRec(payload.regime)
  const fallbackGroup = hasAssets ? null : "REGIME"
  if (!sourceObj) return { columns: defaultCols, rows: [] }

  const out: LedgerRow[] = []
  for (const symKey of Object.keys(sourceObj).sort()) {
    const entry = asRec(sourceObj[symKey])
    const windows = asRec(entry?.windows)
    if (!entry || !windows) continue
    const sym = (str(entry.symbol) ?? symKey).toUpperCase()
    if (symbolFilter && sym !== symbolFilter) continue
    const grp = str(entry.group) ?? fallbackGroup
    for (const wKey of Array.from(new Set(["30D", "90D", "252D", ...Object.keys(windows)]))) {
      const horizons = asRec(windows[wKey])
      if (!horizons) continue
      for (const hKey of Array.from(new Set(["5D", "20D", ...Object.keys(horizons)]))) {
        const m = asRec(horizons[hKey])
        if (m) out.push(mapWalkforwardRow(sym, grp, wKey, hKey, m))
      }
    }
  }
  return { columns: defaultCols, rows: out }
}

const pickPrintD0 = (rets: Record<string, unknown> | null, sym: string): number | null => {
  const entry = asRec(rets?.[sym])
  return entry ? num(entry.d0, entry.D0) : null
}

const pickBucketD0 = (assets: Record<string, unknown> | null, sym: string): number | null => {
  const d0 = asRec(asRec(assets?.[sym])?.D0) ?? asRec(asRec(assets?.[sym])?.d0)
  return d0 ? num(d0.median, d0.mean) : null
}

function extractEventsRows(payload: Record<string, unknown> | null, eventTypeFilter: string | null): LedgerRow[] {
  const studies = asRec(payload?.studies)
  if (!studies) return []
  const out: LedgerRow[] = []

  for (const etype of Object.keys(studies).sort()) {
    const etypeUpper = etype.toUpperCase()
    if (eventTypeFilter && etypeUpper !== eventTypeFilter) continue
    const study = asRec(studies[etype])
    if (!study) continue

    const prints = Array.isArray(study.recentPrints)
      ? study.recentPrints
      : Array.isArray(study.recent_prints) ? study.recent_prints : []
    for (const item of prints) {
      const p = asRec(item)
      if (!p) continue
      const rets = asRec(p.returns)
      out.push({
        event_type: etypeUpper, date: str(p.date), indicator_key: str(p.indicatorKey, p.indicator_key),
        actual: num(p.actual), consensus: num(p.consensus), surprise_z: num(p.surpriseZ, p.surprise_z),
        bucket: str(p.bucket), quadrant: str(p.quadrant), jk_group: str(p.jkGroup, p.jk_group),
        mp_pm_bp: num(p.mpPmBp, p.mp_pm_bp), cbi_pm_bp: num(p.cbiPmBp, p.cbi_pm_bp),
        xau_d0: pickPrintD0(rets, "XAUUSD"), es1_d0: pickPrintD0(rets, "ES1"),
        dxy_d0: pickPrintD0(rets, "DXY"), btc_d0: pickPrintD0(rets, "BTCUSD")
      })
    }

    const byBucket = asRec(study.byBucket) ?? asRec(study.by_bucket)
    if (byBucket) {
      for (const bKey of Array.from(new Set(["BELOW_1SIGMA", "IN_LINE", "ABOVE_1SIGMA", "ALL", ...Object.keys(byBucket)]))) {
        const bkt = asRec(byBucket[bKey])
        if (!bkt) continue
        const assets = asRec(bkt.assets)
        out.push({
          event_type: etypeUpper, date: "BUCKET_SUMMARY", indicator_key: `SUMMARY:${bKey}`,
          actual: num(bkt.nEvents, bkt.n_events), consensus: null, surprise_z: null,
          bucket: bKey, quadrant: "ALL", jk_group: "ALL", mp_pm_bp: null, cbi_pm_bp: null,
          xau_d0: pickBucketD0(assets, "XAUUSD"), es1_d0: pickBucketD0(assets, "ES1"),
          dxy_d0: pickBucketD0(assets, "DXY"), btc_d0: pickBucketD0(assets, "BTCUSD")
        })
      }
    }
  }
  return out
}

function extractDivergenceRows(
  payload: Record<string, unknown> | null,
  asOfUtc: string | null,
  symbolFilter: string | null
): LedgerRow[] {
  const assets = asRec(payload?.assets)
  if (!assets) return []
  const globalAsOf = str(payload?.asOf, payload?.as_of) ?? asOfUtc
  const out: LedgerRow[] = []

  for (const symKey of Object.keys(assets).sort()) {
    const a = asRec(assets[symKey])
    if (!a) continue
    const sym = (str(a.symbol) ?? symKey).toUpperCase()
    if (symbolFilter && sym !== symbolFilter) continue

    const comps = asRec(a.components)
    const inst = asRec(comps?.institutional)
    const ret = asRec(comps?.retail)
    const cotSmart = asRec(inst?.cotSmartMoney)
    const cmeSkew = asRec(inst?.cmeOptionsSkew)
    const cotRet = asRec(ret?.cotRetailCrowding) ?? asRec(ret?.cotLeveragedSpeculators) ?? asRec(ret?.cotManagedMoney)
    const cnnFg = asRec(ret?.cnnFearGreed)
    const etfFlow = asRec(ret?.spotEtfFlow)
    const okxFund = asRec(ret?.okxFunding)
    const okxLiq = asRec(ret?.okxLiquidations)

    out.push({
      as_of: str(a.asOf, a.as_of) ?? globalAsOf, symbol: sym, group: str(a.group),
      classification: str(a.classification),
      inst_score: num(a.instScore, a.inst_score), retail_score: num(a.retailScore, a.retail_score),
      divergence_score: num(a.divergenceScore, a.divergence_score),
      retail_source: str(a.retailSource, a.retail_source),
      cot_smart_z: num(cotSmart?.z52w, cotSmart?.z, cotSmart?.zScore),
      cme_skew_z: num(cmeSkew?.zScore, cmeSkew?.z, cmeSkew?.z52w, cmeSkew?.skewZ),
      cot_retail_z: num(cotRet?.z52w, cotRet?.z, cotRet?.zScore),
      cnn_fg: num(cnnFg?.value, cnnFg?.score),
      etf_z: num(etfFlow?.zBlend, etfFlow?.z, etfFlow?.zScore),
      okx_funding_ann: num(okxFund?.fundingAnnPct, okxFund?.funding_ann_pct, okxFund?.fundingAnn),
      okx_stale_excluded: bool(okxFund?.excludedStale, okxLiq?.excludedStale) ?? false
    })
  }
  return out
}

function deriveTauYears(asOf: string | null, immDate: string | null): number | null {
  if (!asOf || !immDate) return null
  const startMs = Date.parse(`${asOf.slice(0, 10)}T00:00:00Z`)
  const endMs = Date.parse(`${immDate.slice(0, 10)}T00:00:00Z`)
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return null
  return Math.round(((endMs - startMs) / (365 * 86_400_000)) * 10_000) / 10_000
}

function classifyXccyState(basisBps: number | null, fallback: string | null): string | null {
  if (basisBps === null) return fallback
  if (basisBps <= -25) return "USD_SHORTAGE"
  if (basisBps <= -15) return "MILD_STRESS"
  if (basisBps >= 15) return "USD_ABUNDANT"
  return "NORMAL"
}

function extractXccyRows(payload: Record<string, unknown> | null, asOfUtc: string | null): LedgerRow[] {
  if (!payload) return []
  const xccy =
    asRec(payload.xccy_eurusd) ?? asRec(payload.xccyBasis) ?? asRec(payload.xccy) ??
    (payload.front_contract || payload.rows || payload.strip ? payload : null)
  if (!xccy) return []

  const asOf = str(xccy.as_of, xccy.asOf, payload.built_at_utc) ?? asOfUtc
  const frontContract = str(xccy.front_contract, xccy.frontContract)
  const frontSpot = num(xccy.spot)
  const frontFActual = num(xccy.f_actual, xccy.fActual)
  const frontFCip = num(xccy.f_cip, xccy.fCip)
  const topState = str(xccy.state)
  const sourceList =
    Array.isArray(xccy.rows) && xccy.rows.length > 0 ? xccy.rows
    : Array.isArray(xccy.strip) && xccy.strip.length > 0 ? xccy.strip
    : frontContract ? [{ ...xccy, contract: frontContract }] : []

  const out: LedgerRow[] = []
  for (const item of sourceList) {
    const r = asRec(item)
    if (!r) continue
    const contract = str(r.contract)
    const immDate = str(r.imm_date, r.immDate)
    const basisBps = num(r.basis_bps, r.basisBps)
    const isFront = Boolean(contract && frontContract && contract === frontContract)
    out.push({
      as_of: str(r.as_of, r.asOf) ?? asOf, contract, imm_date: immDate,
      tau: num(r.tau) ?? deriveTauYears(asOf, immDate),
      r_us_pct: num(r.r_us_pct, r.r_us, r.rUs), r_eu_pct: num(r.r_eu_pct, r.r_eu, r.rEu),
      spot: num(r.spot) ?? frontSpot,
      f_actual: num(r.f_actual, r.fActual) ?? (isFront ? frontFActual : null),
      f_cip: num(r.f_cip, r.fCip) ?? (isFront ? frontFCip : null),
      basis_bps: basisBps, state: str(r.state) ?? (isFront ? topState : classifyXccyState(basisBps, topState))
    })
  }
  return out
}

export function normalizeLedgerKind(raw: string): WatchQuantLedgerKind | null {
  const k = raw.trim().toLowerCase()
  return k === "walkforward" || k === "events" || k === "divergence" || k === "xccy" ? k : null
}

export function normalizeLedgerFormat(raw: string | null | undefined): WatchQuantLedgerFormat | null {
  const f = (raw ?? "csv").trim().toLowerCase() || "csv"
  return f === "csv" || f === "jsonl" || f === "json" ? f : null
}

export function buildWatchQuantLedgerFromSnapshot(input: {
  readonly kind: WatchQuantLedgerKind
  readonly format: WatchQuantLedgerFormat
  readonly payload: Record<string, unknown> | null
  readonly asOfUtc: string | null
  readonly symbol?: string | null
  readonly eventType?: string | null
}): WatchQuantLedgerResult {
  const symbolFilter = input.symbol?.trim() ? input.symbol.trim().toUpperCase() : null
  const eventTypeFilter = input.eventType?.trim() ? input.eventType.trim().toUpperCase() : null
  let columns = COLUMNS_BY_KIND[input.kind]
  let rows: LedgerRow[]
  if (input.kind === "walkforward") {
    const wf = extractWalkforward(input.payload, symbolFilter)
    columns = wf.columns
    rows = wf.rows
  } else if (input.kind === "events") {
    rows = extractEventsRows(input.payload, eventTypeFilter)
  } else if (input.kind === "divergence") {
    rows = extractDivergenceRows(input.payload, input.asOfUtc, symbolFilter)
  } else {
    rows = extractXccyRows(input.payload, input.asOfUtc)
  }

  const filename = `arkwatch-ledger-${input.kind}.${input.format}`
  const contentType =
    input.format === "csv" ? "text/csv; charset=utf-8"
    : input.format === "jsonl" ? "application/x-ndjson; charset=utf-8"
    : "application/json; charset=utf-8"
  const body =
    input.format === "csv" ? formatCsv(columns, rows)
    : input.format === "jsonl" ? rows.map((r) => JSON.stringify(r)).join("\n")
    : JSON.stringify({ kind: input.kind, asOfUtc: input.asOfUtc, rowCount: rows.length, columns, rows })

  return { kind: input.kind, format: input.format, contentType, filename, asOfUtc: input.asOfUtc, rowCount: rows.length, columns, rows, body }
}

export function getWatchQuantLedger(input: WatchQuantLedgerInput) {
  return Effect.gen(function* () {
    const kind = normalizeLedgerKind(input.kind)
    if (!kind) {
      return yield* Effect.fail(new ValidationError({
        message: "Query parameter 'kind' must be 'walkforward', 'events', 'divergence', or 'xccy'",
        field: "kind"
      }))
    }
    const format = normalizeLedgerFormat(input.format)
    if (!format) {
      return yield* Effect.fail(new ValidationError({
        message: "Query parameter 'format' must be 'csv', 'jsonl', or 'json'",
        field: "format"
      }))
    }
    const dbService = yield* DbService
    const snaps = yield* dbService.query(
      (db) => db.select().from(watchSnapshots).where(eq(watchSnapshots.key, SNAPSHOT_KEY_BY_KIND[kind])),
      `loadQuantLedgerSnapshot:${kind}`
    )
    const snap = snaps[0] ?? null
    return buildWatchQuantLedgerFromSnapshot({
      kind, format,
      payload: (snap?.payloadJson as Record<string, unknown> | null) ?? null,
      asOfUtc: snap?.asOfUtc ?? null,
      symbol: input.symbol ?? null,
      eventType: input.eventType ?? null
    })
  }).pipe(Effect.withSpan("watch.quant.ledger"))
}
