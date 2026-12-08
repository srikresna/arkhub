import { asAlertRecord } from "./watchAlertsEvaluator"

export const INSTITUTIONAL_ALERT_DEFAULTS = {
  repoDvpSofrBp: 15,
  repoDvpSofrCriticalBp: 25,
  repoGcfTriBp: 15,
  xccyEurGbpShortageBp: -25,
  xccyJpyShortageBp: -45,
  xccyProxyShortageBp: -40,
  stableFiatDepegBp: 50,
  stableUsdeDepegBp: 100,
  deribitDvolShock: 75,
  deribitSlopeInvert: -5,
  deribitRr25Panic: -8,
  comexRegPctFloor: 25,
  comexDailyDrainPct: 5,
  cushingTankFloorMbbl: 22,
  cushingWowShockMbbl: 3,
  cushingZThreshold: 2.0,
  snbSightZThreshold: 2.0,
  carryCrashFsiMin: 2.0,
  carryCrashVixMin: 28,
  carryCrashMoveMin: 120
} as const

function toNum(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null
}

function toStr(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null
}

export function isQuarterEndOrTaxDate(isoDate: string): {
  readonly isWindowDressing: boolean
  readonly reason: string | null
} {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim())
  if (!m) return { isWindowDressing: false, reason: null }
  const month = Number(m[2])
  const day = Number(m[3])

  const isQeEnd =
    (month === 3 && day >= 29) ||
    (month === 6 && day >= 28) ||
    (month === 9 && day >= 28) ||
    (month === 12 && day >= 29)
  const isQeStart = (month === 1 || month === 4 || month === 7 || month === 10) && day <= 2
  if (isQeEnd || isQeStart) {
    return { isWindowDressing: true, reason: "Quarter-end balance-sheet window-dressing" }
  }

  const isTaxDate = (month === 4 || month === 6 || month === 9 || month === 12) && day >= 14 && day <= 16
  if (isTaxDate) {
    return { isWindowDressing: true, reason: "US Treasury tax-date settlement" }
  }
  return { isWindowDressing: false, reason: null }
}

export function extractRepoSpread(bundle: Record<string, unknown> | null): {
  readonly ts: string
  readonly dvpSofrBp: number | null
  readonly gcfTriBp: number | null
} {
  const charts = asAlertRecord(bundle?.i096_plumbing_energy_charts)
  const hist = Array.isArray(charts?.ofr_repo_history) ? charts.ofr_repo_history : []
  if (hist.length > 0) {
    let dvpSofrBp: number | null = null
    let dvpTs: string | null = null
    let gcfTriBp: number | null = null
    let gcfTs: string | null = null
    for (let i = hist.length - 1; i >= 0; i -= 1) {
      const row = asAlertRecord(hist[i])
      if (!row) continue
      if (dvpSofrBp === null) {
        const directBp = toNum(row.dvp_minus_sofr_bp)
        const dvp = toNum(row.dvp_rate)
        const sofr = toNum(row.sofr_rate)
        if (directBp !== null) {
          dvpSofrBp = Math.round(directBp * 10) / 10
          dvpTs = toStr(row.ts)
        } else if (dvp !== null && sofr !== null) {
          dvpSofrBp = Math.round((dvp - sofr) * 1000) / 10
          dvpTs = toStr(row.ts)
        }
      }
      if (gcfTriBp === null) {
        const directGcf = toNum(row.gcf_minus_tri_bp)
        const gcf = toNum(row.gcf_rate)
        const tri = toNum(row.tri_rate)
        if (directGcf !== null) {
          gcfTriBp = Math.round(directGcf * 10) / 10
          gcfTs = toStr(row.ts)
        } else if (gcf !== null && tri !== null) {
          gcfTriBp = Math.round((gcf - tri) * 1000) / 10
          gcfTs = toStr(row.ts)
        }
      }
      if (dvpSofrBp !== null && gcfTriBp !== null) break
    }
    if (dvpSofrBp !== null || gcfTriBp !== null) {
      const lastHist = asAlertRecord(hist[hist.length - 1])
      return {
        ts: dvpTs ?? gcfTs ?? toStr(lastHist?.ts) ?? toStr(charts?.as_of) ?? "unknown",
        dvpSofrBp,
        gcfTriBp
      }
    }
  }

  const vol = asAlertRecord(bundle?.i095_vol_plumbing)
  const repoRows = Array.isArray(vol?.ofr_repo) ? vol.ofr_repo : []
  let dvp: number | null = null
  let gcfUst: number | null = null
  let triUst: number | null = null
  let gcfAll: number | null = null
  let triAll: number | null = null
  let sofr: number | null = null
  let ts = toStr(vol?.as_of) ?? "unknown"
  for (const item of repoRows) {
    const rec = asAlertRecord(item)
    if (!rec) continue
    const sid = toStr(rec.series_id) ?? ""
    const val = toNum(rec.rate_or_val)
    if (toStr(rec.ts)) ts = toStr(rec.ts)!
    if (sid === "OFR:REPO_DVP_RATE") dvp = val
    else if (sid === "OFR:REPO_GCF_UST_RATE") gcfUst = val
    else if (sid === "OFR:REPO_TRI_UST_RATE") triUst = val
    else if (sid === "OFR:REPO_GCF_RATE") gcfAll = val
    else if (sid === "OFR:REPO_TRI_RATE") triAll = val
    else if (sid === "FRED:SOFR" || sid === "NYFED:SOFR") sofr = val
  }
  if (sofr === null) {
    const mmp = asAlertRecord(bundle?.money_market_plumbing)
    const mmpRates = asAlertRecord(mmp?.rates)
    const dlp = asAlertRecord(bundle?.daily_liquidity_pulse)
    const dlpFunding = asAlertRecord(dlp?.funding)
    const dlpSofrIorb = asAlertRecord(dlp?.sofr_iorb)
    sofr =
      toNum(mmp?.sofr_rate) ??
      toNum(mmp?.sofr) ??
      toNum(mmpRates?.sofr) ??
      toNum(dlp?.sofr_rate) ??
      toNum(dlp?.sofr) ??
      toNum(dlpFunding?.sofr) ??
      toNum(dlpSofrIorb?.sofr)
    if (sofr === null) {
      const mmpRows = [
        ...(Array.isArray(mmp?.rows) ? mmp.rows : []),
        ...(Array.isArray(mmp?.items) ? mmp.items : [])
      ]
      for (const r of mmpRows) {
        const rec = asAlertRecord(r)
        const sid = toStr(rec?.series_id) ?? ""
        if (sid === "FRED:SOFR" || sid === "NYFED:SOFR") {
          sofr = toNum(rec?.value) ?? toNum(rec?.rate_or_val) ?? toNum(rec?.latest)
          if (sofr !== null) break
        }
      }
    }
  }
  const effGcf = gcfUst ?? gcfAll
  const effTri = triUst ?? triAll
  return {
    ts,
    dvpSofrBp: dvp !== null && sofr !== null ? Math.round((dvp - sofr) * 1000) / 10 : null,
    gcfTriBp: effGcf !== null && effTri !== null ? Math.round((effGcf - effTri) * 1000) / 10 : null
  }
}

export function isBasisSqueezeActive(bundle: Record<string, unknown> | null): {
  readonly active: boolean
  readonly asOf: string
  readonly crowdedCount: number
  readonly dvpSofrBp: number | null
} {
  const cot = asAlertRecord(bundle?.i096_cot_matrix_30)
  const asOf = toStr(cot?.as_of) ?? "unknown"
  const groups = asAlertRecord(cot?.groups)
  const rates = Array.isArray(groups?.rates) ? groups.rates : []
  const ustCodes = new Set(["ZN", "ZB", "UB"])
  let crowdedCount = 0
  for (const row of rates) {
    const rec = asAlertRecord(row)
    if (!rec) continue
    const contractId = (toStr(rec.instrument) ?? toStr(rec.code) ?? "").toUpperCase()
    const z3y = toNum(rec.z_3y)
    if (ustCodes.has(contractId) && z3y !== null && z3y <= -1.5) {
      crowdedCount += 1
    }
  }
  const repo = extractRepoSpread(bundle)
  const dvpSofrBp = repo.dvpSofrBp ?? toNum(cot?.dvp_sofr_bp)
  const repoStressed =
    (dvpSofrBp !== null && dvpSofrBp >= INSTITUTIONAL_ALERT_DEFAULTS.repoDvpSofrBp) ||
    (dvpSofrBp === null && cot?.repo_stressed === true)
  const crowdedShorts = crowdedCount >= 1 || cot?.basis_trade_squeeze === true
  return {
    active: crowdedShorts && repoStressed,
    asOf,
    crowdedCount,
    dvpSofrBp
  }
}

export function extractXccyShortages(bundle: Record<string, unknown> | null): Map<
  string,
  { readonly pair: string; readonly frontBp: number; readonly rateQuality: string; readonly asOf: string }
> {
  const out = new Map<
    string,
    { readonly pair: string; readonly frontBp: number; readonly rateQuality: string; readonly asOf: string }
  >()
  const gfx = asAlertRecord(bundle?.i095_global_fx_flows)
  const xccy = asAlertRecord(gfx?.fx_xccy_term_structure)
  const asOf = toStr(xccy?.as_of) ?? toStr(gfx?.as_of) ?? "unknown"
  const pairs = Array.isArray(xccy?.pairs) ? xccy.pairs : []
  for (const row of pairs) {
    const rec = asAlertRecord(row)
    if (!rec) continue
    const pair = (toStr(rec.pair) ?? "").toUpperCase()
    const frontBp = toNum(rec.front_3m_bp)
    const state = (toStr(rec.state) ?? "").toUpperCase()
    const rateQuality = toStr(rec.rate_quality) ?? "unknown"
    if (!pair || frontBp === null) continue
    const isProxy = rateQuality === "sovereign_proxy" || pair === "AUDUSD"
    const thresh = isProxy
      ? INSTITUTIONAL_ALERT_DEFAULTS.xccyProxyShortageBp
      : pair === "USDJPY"
        ? INSTITUTIONAL_ALERT_DEFAULTS.xccyJpyShortageBp
        : INSTITUTIONAL_ALERT_DEFAULTS.xccyEurGbpShortageBp
    const triggered = frontBp <= thresh || (!isProxy && (state === "SHORTAGE" || state === "USD_SHORTAGE"))
    if (triggered) {
      out.set(pair, { pair, frontBp, rateQuality, asOf })
    }
  }
  const fxG8 = asAlertRecord(bundle?.fx_g8_institutional)
  const xccy7 = asAlertRecord(fxG8?.xccy_7pairs)
  if (xccy7) {
    const fxAsOf = toStr(fxG8?.as_of) ?? asOf
    for (const [key, rawRow] of Object.entries(xccy7)) {
      const rec = asAlertRecord(rawRow)
      if (!rec) continue
      const status = (toStr(rec.status) ?? "").toLowerCase()
      if (status !== "ok") continue
      const pair = (toStr(rec.pair) ?? key).toUpperCase()
      if (!pair || out.has(pair)) continue
      const frontBp = toNum(rec.front_3m_bp)
      const state = (toStr(rec.state) ?? "").toUpperCase()
      const rateQuality = toStr(rec.rate_quality) ?? "unknown"
      const isProxy = rateQuality === "sovereign_proxy" || pair === "AUDUSD"
      const thresh = isProxy
        ? INSTITUTIONAL_ALERT_DEFAULTS.xccyProxyShortageBp
        : pair === "USDJPY"
          ? INSTITUTIONAL_ALERT_DEFAULTS.xccyJpyShortageBp
          : INSTITUTIONAL_ALERT_DEFAULTS.xccyEurGbpShortageBp
      const triggered =
        state === "USD_SHORTAGE" ||
        state === "SHORTAGE" ||
        (frontBp !== null && frontBp <= thresh)
      if (triggered) {
        out.set(pair, {
          pair,
          frontBp: frontBp ?? thresh,
          rateQuality,
          asOf: toStr(rec.trade_date) ?? fxAsOf
        })
      }
    }
  }
  return out
}

export function extractStableDepegs(bundle: Record<string, unknown> | null): Map<
  string,
  { readonly symbol: string; readonly devBp: number; readonly isSynthetic: boolean; readonly ts: string }
> {
  const out = new Map<
    string,
    { readonly symbol: string; readonly devBp: number; readonly isSynthetic: boolean; readonly ts: string }
  >()
  const crypto = asAlertRecord(bundle?.i095_crypto_inst)
  const rows = Array.isArray(crypto?.stablecoins) ? crypto.stablecoins : []
  const fallbackTs = toStr(crypto?.as_of) ?? "unknown"
  for (const row of rows) {
    const rec = asAlertRecord(row)
    if (!rec) continue
    const sym = (toStr(rec.symbol) ?? "").toUpperCase()
    const devBp = toNum(rec.peg_dev_bp)
    if (!sym || devBp === null) continue
    const isSynthetic = sym === "USDE"
    const thresh = isSynthetic
      ? INSTITUTIONAL_ALERT_DEFAULTS.stableUsdeDepegBp
      : INSTITUTIONAL_ALERT_DEFAULTS.stableFiatDepegBp
    if (Math.abs(devBp) >= thresh) {
      out.set(sym, { symbol: sym, devBp, isSynthetic, ts: toStr(rec.ts) ?? fallbackTs })
    }
  }
  return out
}

export function extractDeribitShocks(bundle: Record<string, unknown> | null): Map<
  string,
  { readonly ccy: string; readonly dvol: number | null; readonly slope: number | null; readonly rr25: number | null; readonly ts: string }
> {
  const out = new Map<
    string,
    { readonly ccy: string; readonly dvol: number | null; readonly slope: number | null; readonly rr25: number | null; readonly ts: string }
  >()
  const crypto = asAlertRecord(bundle?.i095_crypto_inst)
  const rows = Array.isArray(crypto?.deribit) ? crypto.deribit : []
  const fallbackTs = toStr(crypto?.as_of) ?? "unknown"
  for (const row of rows) {
    const rec = asAlertRecord(row)
    if (!rec) continue
    const ccy = (toStr(rec.currency) ?? "").toUpperCase()
    if (!ccy) continue
    const dvol = toNum(rec.dvol_close)
    const slope = toNum(rec.iv_term_slope_30_7)
    const rr25 = toNum(rec.rr25_7d)
    const dvolHigh = dvol !== null && dvol >= INSTITUTIONAL_ALERT_DEFAULTS.deribitDvolShock
    const backwardPanic =
      slope !== null &&
      slope <= INSTITUTIONAL_ALERT_DEFAULTS.deribitSlopeInvert &&
      rr25 !== null &&
      rr25 <= INSTITUTIONAL_ALERT_DEFAULTS.deribitRr25Panic
    if (dvolHigh || backwardPanic) {
      out.set(ccy, { ccy, dvol, slope, rr25, ts: toStr(rec.ts) ?? fallbackTs })
    }
  }
  return out
}

export function extractComexDrains(bundle: Record<string, unknown> | null): Map<
  string,
  { readonly metal: string; readonly regPct: number | null; readonly drainPct: number | null; readonly ts: string }
> {
  const out = new Map<
    string,
    { readonly metal: string; readonly regPct: number | null; readonly drainPct: number | null; readonly ts: string }
  >()
  const me = asAlertRecord(bundle?.i095_metals_energy)
  const rows = Array.isArray(me?.comex_stocks) ? me.comex_stocks : []
  const fallbackTs = toStr(me?.as_of) ?? "unknown"
  for (const row of rows) {
    const rec = asAlertRecord(row)
    if (!rec) continue
    const metal = (toStr(rec.metal) ?? "").toUpperCase()
    if (!metal) continue
    const regPct = toNum(rec.registered_pct)
    const reg = toNum(rec.registered)
    const regChgPct = toNum(rec.registered_daily_change_pct)
    const regChg = toNum(rec.registered_daily_change)
    let drainPct: number | null = null
    if (regChgPct !== null) {
      drainPct = regChgPct < 0 ? Math.round(Math.abs(regChgPct) * 10) / 10 : null
    } else if (reg !== null && reg > 0 && regChg !== null && regChg < 0) {
      const prevReg = reg - regChg
      drainPct = prevReg > 0 ? Math.round((Math.abs(regChg) / prevReg) * 1000) / 10 : null
    }
    const lowShare = regPct !== null && regPct <= INSTITUTIONAL_ALERT_DEFAULTS.comexRegPctFloor
    const sharpDrain = drainPct !== null && drainPct >= INSTITUTIONAL_ALERT_DEFAULTS.comexDailyDrainPct
    if (lowShare || sharpDrain) {
      out.set(metal, { metal, regPct, drainPct, ts: toStr(rec.ts) ?? fallbackTs })
    }
  }
  return out
}

export function extractEiaCushingShock(bundle: Record<string, unknown> | null): {
  readonly active: boolean
  readonly valMbbl: number | null
  readonly wowMbbl: number | null
  readonly z5y: number | null
  readonly pctile5y: number | null
  readonly ts: string
} {
  const me = asAlertRecord(bundle?.i095_metals_energy)
  const eia = asAlertRecord(me?.eia_weekly)
  const rows = Array.isArray(eia?.rows) ? eia.rows : []
  const charts = asAlertRecord(bundle?.i096_plumbing_energy_charts)
  const seasonalSummary = asAlertRecord(charts?.eia_seasonal_summary)
  const findSeasonal = (sid: string): Record<string, unknown> | null => {
    if (!seasonalSummary) return null
    const direct =
      asAlertRecord(seasonalSummary[sid]) ??
      asAlertRecord(seasonalSummary["W_EPC0_SAX_YCUOK_MBBL"])
    if (direct) return direct
    for (const [k, v] of Object.entries(seasonalSummary)) {
      const upper = k.toUpperCase()
      if (upper.includes("CUSHING") || upper.includes("YCUOK")) return asAlertRecord(v)
    }
    return null
  }
  const fallbackTs = toStr(eia?.as_of) ?? toStr(me?.as_of) ?? toStr(charts?.as_of) ?? "unknown"
  for (const row of rows) {
    const rec = asAlertRecord(row)
    if (!rec) continue
    const sid = (toStr(rec.series_id) ?? "").toUpperCase()
    const name = (toStr(rec.name) ?? "").toLowerCase()
    if (!sid.includes("CUSHING") && !sid.includes("YCUOK") && !name.includes("cushing")) continue
    const rawVal = toNum(rec.value)
    const rawWow = toNum(rec.wow_change)
    const unit = (toStr(rec.unit) ?? "").toUpperCase()
    const scale = unit === "MBBL" ? 1 / 1000 : 1
    const valMbbl = rawVal !== null ? Math.round(rawVal * scale * 100) / 100 : null
    const wowMbbl = rawWow !== null ? Math.round(rawWow * scale * 100) / 100 : null
    const summaryEntry = findSeasonal(sid)
    const z5y =
      toNum(rec.z_seasonal_5y) ??
      toNum(summaryEntry?.seasonal_5y_z) ??
      toNum(summaryEntry?.z_seasonal_5y)
    const pctile5y =
      toNum(rec.pctile_5y) ??
      toNum(summaryEntry?.seasonal_5y_pctile) ??
      toNum(summaryEntry?.pctile_5y)
    const active =
      (z5y !== null && Math.abs(z5y) >= INSTITUTIONAL_ALERT_DEFAULTS.cushingZThreshold) ||
      (pctile5y !== null && pctile5y <= 10) ||
      (valMbbl !== null && valMbbl <= INSTITUTIONAL_ALERT_DEFAULTS.cushingTankFloorMbbl) ||
      (wowMbbl !== null && Math.abs(wowMbbl) >= INSTITUTIONAL_ALERT_DEFAULTS.cushingWowShockMbbl)
    return { active, valMbbl, wowMbbl, z5y, pctile5y, ts: toStr(rec.ts) ?? toStr(summaryEntry?.ts) ?? fallbackTs }
  }
  const summaryOnly = findSeasonal("W_EPC0_SAX_YCUOK_MBBL")
  if (summaryOnly) {
    const z5y = toNum(summaryOnly.seasonal_5y_z) ?? toNum(summaryOnly.z_seasonal_5y)
    const pctile5y = toNum(summaryOnly.seasonal_5y_pctile) ?? toNum(summaryOnly.pctile_5y)
    const active =
      (z5y !== null && Math.abs(z5y) >= INSTITUTIONAL_ALERT_DEFAULTS.cushingZThreshold) ||
      (pctile5y !== null && pctile5y <= 10)
    return { active, valMbbl: null, wowMbbl: null, z5y, pctile5y, ts: toStr(summaryOnly.ts) ?? fallbackTs }
  }
  return { active: false, valMbbl: null, wowMbbl: null, z5y: null, pctile5y: null, ts: fallbackTs }
}

export function extractFxSnbSightDepSurge(bundle: Record<string, unknown> | null): {
  readonly active: boolean
  readonly z4w: number | null
  readonly delta4wChfM: number | null
  readonly latestChfM: number | null
  readonly asOf: string
} {
  const fx = asAlertRecord(bundle?.fx_g8_institutional)
  const radar = asAlertRecord(fx?.intervention_tot_radar)
  const snb = asAlertRecord(radar?.snb_sight_deposits)
  const z4w = toNum(snb?.z_4w)
  const delta4wChfM = toNum(snb?.delta_4w_chf_m)
  const latestChfM = toNum(snb?.latest_chf_m)
  const asOf = toStr(snb?.as_of) ?? toStr(fx?.as_of) ?? "unknown"
  const active =
    snb?.surge_active === true ||
    (z4w !== null && z4w >= INSTITUTIONAL_ALERT_DEFAULTS.snbSightZThreshold)
  return { active, z4w, delta4wChfM, latestChfM, asOf }
}

export function extractFxMofJpyIntervention(bundle: Record<string, unknown> | null): {
  readonly active: boolean
  readonly amountJpy100m: number | null
  readonly eventCount: number
  readonly asOf: string
} {
  const fx = asAlertRecord(bundle?.fx_g8_institutional)
  const radar = asAlertRecord(fx?.intervention_tot_radar)
  const mof = asAlertRecord(radar?.mof_intervention)
  const events = Array.isArray(mof?.recent_events) ? mof.recent_events : []
  const amountJpy100m = toNum(mof?.latest_amount_jpy_100m)
  const asOf = toStr(mof?.as_of) ?? toStr(fx?.as_of) ?? "unknown"
  const active = mof?.active === true || mof?.recent_active === true
  return { active, amountJpy100m, eventCount: events.length, asOf }
}

export function extractFxCarryCrashGate(bundle: Record<string, unknown> | null): {
  readonly active: boolean
  readonly reasons: readonly string[]
  readonly fsi: number | null
  readonly vix: number | null
  readonly move: number | null
  readonly asOf: string
} {
  const vol = asAlertRecord(bundle?.i095_vol_plumbing)
  const crossVol = asAlertRecord(bundle?.cross_asset_vol)
  const fx = asAlertRecord(bundle?.fx_g8_institutional)
  const ofrFsi = asAlertRecord(vol?.ofr_fsi)
  const fsi = toNum(ofrFsi?.total) ?? toNum(asAlertRecord(fx?.carry_crash_gate)?.ofr_fsi)
  let vix = toNum(asAlertRecord(fx?.carry_crash_gate)?.vix)
  let move = toNum(asAlertRecord(fx?.carry_crash_gate)?.move)
  let volTs: string | null = null
  const crossItems = Array.isArray(crossVol?.items) ? crossVol.items : []
  for (const row of crossItems) {
    const rec = asAlertRecord(row)
    if (!rec) continue
    const sid = (toStr(rec.series_id) ?? "").toUpperCase()
    const val = toNum(rec.value)
    if (val === null) continue
    if (sid === "FRED:VIXCLS") {
      vix = val
      volTs = toStr(rec.ts) ?? volTs
    } else if (sid === "YAHOO:MOVE") {
      move = val
      volTs = toStr(rec.ts) ?? volTs
    }
  }
  const reasons: string[] = []
  if (fsi !== null && fsi >= INSTITUTIONAL_ALERT_DEFAULTS.carryCrashFsiMin) {
    reasons.push(`OFR_FSI=${fsi >= 0 ? "+" : ""}${fsi.toFixed(2)}`)
  }
  if (vix !== null && vix >= INSTITUTIONAL_ALERT_DEFAULTS.carryCrashVixMin) {
    reasons.push(`VIX=${vix.toFixed(1)}`)
  }
  if (move !== null && move >= INSTITUTIONAL_ALERT_DEFAULTS.carryCrashMoveMin) {
    reasons.push(`MOVE=${move.toFixed(1)}`)
  }
  const xccyShortages = extractXccyShortages(bundle)
  if (xccyShortages.size > 0) {
    reasons.push(`XCCY_SHORTAGE(${Array.from(xccyShortages.keys()).join(",")})`)
  }
  const asOf = toStr(vol?.as_of) ?? volTs ?? toStr(fx?.as_of) ?? "unknown"
  return { active: reasons.length > 0, reasons, fsi, vix, move, asOf }
}

export function extractFxCbVerbalIntervention(bundle: Record<string, unknown> | null): Map<
  string,
  {
    readonly bankCode: string
    readonly title: string
    readonly publishedAtUtc: string
    readonly toneScore: number | null
  }
> {
  const out = new Map<
    string,
    {
      readonly bankCode: string
      readonly title: string
      readonly publishedAtUtc: string
      readonly toneScore: number | null
    }
  >()
  const fx = asAlertRecord(bundle?.fx_g8_institutional)
  const wire = asAlertRecord(fx?.cb_tone_wire)
  const items = Array.isArray(wire?.recent_items) ? wire.recent_items : []
  const fallbackTs = toStr(fx?.as_of) ?? "unknown"
  for (const raw of items) {
    const rec = asAlertRecord(raw)
    if (!rec || rec.verbal_intervention_flag !== true) continue
    const bankCode = (toStr(rec.bank_code) ?? "").toUpperCase()
    if (!bankCode || out.has(bankCode)) continue
    out.set(bankCode, {
      bankCode,
      title: toStr(rec.title) ?? `${bankCode} verbal intervention`,
      publishedAtUtc: toStr(rec.published_at_utc) ?? fallbackTs,
      toneScore: toNum(rec.tone_score)
    })
  }
  return out
}
