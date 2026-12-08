export type DecisionScalarTier = 0 | 0.25 | 0.5 | 0.75 | 1.0
export type DecisionHorizonCap = "FLAT" | "1-5D" | "5-20D" | "20-60D"
export type DecisionActionBucket = "TOP_LONGS" | "TOP_SHORTS" | "WAIT_PULLBACK" | "FLAT_VETOED"
export type DecisionDirection = "LONG" | "SHORT" | "FLAT"

export interface DecisionHardVetos {
  readonly rq03CryptoVeto?: boolean
  readonly ebpTailGuard?: boolean
  readonly ebpVal?: number | null
  readonly cashDrainAlert?: boolean
  readonly sofrScarcityGate?: boolean
  readonly bis1380GoldDashForCash?: boolean
  readonly metalsDefensiveOverlay?: boolean
}

export interface WatchDecisionConflictInput {
  readonly symbol: string
  readonly assetGroup?: string | null
  readonly regimeScore?: number | null
  readonly regimeLabel?: string | null
  readonly quadrant?: string | null
  readonly score20d: number
  readonly verdict20d?: "TAILWIND" | "MIXED" | "HEADWIND" | string | null
  readonly scoreFast1_5d?: number | null
  readonly verdictFast1_5d?: string | null
  readonly score1_5d?: number | null
  readonly verdict1_5d?: string | null
  readonly divergenceClass?: string | null
  readonly systemicDeltaArZ?: number | null
  readonly walkforwardStatus?: string | null
  readonly stretch20Atr?: number | null
  readonly eventWithin48hHighSigma?: boolean
  readonly cryptoVolScale?: number | null
  readonly hardVetos?: DecisionHardVetos | null
}

export interface WatchDecisionRuleTrace {
  readonly ruleId: string
  readonly effect: string
  readonly scalarAfter: DecisionScalarTier
  readonly detailEn: string
  readonly detailId: string
}

export interface WatchDecisionConflictResult {
  readonly symbol: string
  readonly direction: DecisionDirection
  readonly bucket: DecisionActionBucket
  readonly scalar: DecisionScalarTier
  readonly horizonCap: DecisionHorizonCap
  readonly primaryRuleId: string
  readonly vetoActive: boolean
  readonly stretchDowngraded: boolean
  readonly eventCautionActive: boolean
  readonly appliedRules: readonly WatchDecisionRuleTrace[]
  readonly rationaleEn: string
  readonly rationaleId: string
}

export interface ConditionalExpectancyCell {
  readonly asset: string
  readonly scoreBucket: "STRONG_BULL" | "BULL" | "NEUTRAL" | "BEAR" | "STRONG_BEAR" | string
  readonly dalioQuadrant: string | null
  readonly fallbackToUnconditional: boolean
  readonly sampleN: number
  readonly hitRate20dPct: number | null
  readonly median20dPct: number | null
  readonly cvar5_20dPct: number | null
  readonly confidenceTier: "HIGH" | "MEDIUM" | "LOW" | "INSUFFICIENT" | string
}

export interface DailyActionSheetCrmConflict {
  readonly openDirection: "LONG" | "SHORT" | "MIXED" | "FLAT"
  readonly conflictStatus: "ALIGNED" | "CONFLICT_HEADWIND" | "CONFLICT_VETO" | "FLAT"
  readonly openNotionalUsd: number
  readonly openRiskUsd: number
  readonly openTradeCount: number
  readonly openTradeIds: readonly string[]
}

export interface DailyActionSheetItem {
  readonly symbol: string
  readonly name?: string
  readonly group?: string
  readonly bucket: DecisionActionBucket
  readonly direction: DecisionDirection
  readonly score20d: number
  readonly verdict20d?: string | null
  readonly scoreFast1_5d?: number | null
  readonly score1_5d?: number | null
  readonly verdictFast1_5d?: string | null
  readonly maxRiskScalar: number
  readonly ruleFired: string
  readonly horizon: DecisionHorizonCap
  readonly entryTrigger: number | null
  readonly invalidationLevel: number | null
  readonly invalidationReason: string | null
  readonly fairValueZ: number | null
  readonly stretch20Atr: number | null
  readonly impliedEventMovePct: number | null
  readonly walkforwardStatus?: string | null
  readonly vetoActive?: boolean
  readonly conditionalExpectancy?: ConditionalExpectancyCell | null
  readonly crmConflict?: DailyActionSheetCrmConflict
}

export interface DailyActionSheetSnapshot {
  readonly asOf: string | null
  readonly regimeLabel?: string | null
  readonly regimeScore?: number | null
  readonly dalioQuadrant?: string | null
  readonly items: readonly DailyActionSheetItem[]
  readonly buckets?: Readonly<Record<string, readonly DailyActionSheetItem[]>>
}

const CRYPTO_SET = new Set(["BTCUSD", "ETHUSD", "SOLUSD", "BTC", "ETH"])
const INDICES_SET = new Set(["ES1", "NQ1", "YM1", "US500", "NAS100", "US30"])
const ENERGY_SET = new Set(["CL1", "BZ1", "WTI", "BRENT"])
const FX_CROSS_SET = new Set([
  "EURGBP", "EURJPY", "EURCHF", "EURAUD", "EURCAD", "EURNZD",
  "GBPJPY", "GBPCHF", "GBPAUD", "GBPCAD", "GBPNZD",
  "AUDJPY", "AUDCAD", "AUDCHF", "AUDNZD",
  "NZDJPY", "NZDCAD", "NZDCHF",
  "CADJPY", "CADCHF", "CHFJPY"
])
export const WATCH_RISK_ON_ASSETS = new Set<string>([
  "ES1", "NQ1", "YM1", "BTCUSD", "ETHUSD", "SOLUSD", "HG1", "CL1", "BZ1",
  "AUDUSD", "NZDUSD", "AUDJPY", "NZDJPY", "CADJPY", "EURJPY", "GBPJPY",
  "AUDCHF", "NZDCHF", "CADCHF"
])
const PRECIOUS_METALS_SET = new Set(["XAUUSD", "XAGUSD"])
const PRO_RISK_OFF_USD_SET = new Set(["DXY", "USDCAD"])
const SAFE_HAVEN_FUNDING_FX_SET = new Set(["USDJPY", "USDCHF"])
const REGIME_RISK_ON_THRESHOLD = 0.3
const REGIME_RISK_OFF_THRESHOLD = -0.3
const NEUTRAL_SCORE_BAND = 20

const SCALAR_STEPS: readonly DecisionScalarTier[] = [0, 0.25, 0.5, 0.75, 1.0]

export function resolveActionSheetFastScore(item: {
  readonly scoreFast1_5d?: number | null
  readonly score1_5d?: number | null
}): number | null {
  const val = item.scoreFast1_5d ?? item.score1_5d
  return typeof val === "number" && Number.isFinite(val) ? val : null
}

function inferDecisionAssetGroup(sym: string, explicitGroup?: string | null): string {
  const raw = (explicitGroup ?? "").trim().toUpperCase()
  if (raw) return raw
  if (CRYPTO_SET.has(sym)) return "CRYPTO"
  if (INDICES_SET.has(sym)) return "INDICES"
  if (ENERGY_SET.has(sym)) return "ENERGY"
  if (PRECIOUS_METALS_SET.has(sym) || sym === "HG1") return "METALS"
  if (FX_CROSS_SET.has(sym)) return "FX_CROSS"
  return "FX"
}

function resolveCompassDirection(
  sym: string,
  groupNorm: string,
  regimeScore: number | null,
  metalsDefensiveOverlay: boolean
): -1 | 0 | 1 {
  if (PRECIOUS_METALS_SET.has(sym) && metalsDefensiveOverlay) return 1
  if (regimeScore === null || !Number.isFinite(regimeScore) || groupNorm === "FX_CROSS") return 0
  if (regimeScore > REGIME_RISK_ON_THRESHOLD) {
    if (PRO_RISK_OFF_USD_SET.has(sym)) return -1
    if (SAFE_HAVEN_FUNDING_FX_SET.has(sym)) return 1
    return 1
  }
  if (regimeScore < REGIME_RISK_OFF_THRESHOLD) {
    if (PRO_RISK_OFF_USD_SET.has(sym)) return 1
    if (SAFE_HAVEN_FUNDING_FX_SET.has(sym)) return -1
    return -1
  }
  return 0
}

export function quantizeDecisionScalar(raw: number): DecisionScalarTier {
  if (!Number.isFinite(raw) || raw <= 0) return 0
  if (raw >= 1) return 1.0
  let best: DecisionScalarTier = 0
  for (const step of SCALAR_STEPS) {
    if (step <= raw + 1e-9) best = step
  }
  return best
}

function capHorizon(current: DecisionHorizonCap, maxCap: DecisionHorizonCap): DecisionHorizonCap {
  const rank: Readonly<Record<DecisionHorizonCap, number>> = {
    FLAT: 0,
    "1-5D": 1,
    "5-20D": 2,
    "20-60D": 3
  }
  return rank[current] <= rank[maxCap] ? current : maxCap
}

function humanizeDirection(dir: DecisionDirection, isId: boolean): string {
  if (dir === "LONG") return isId ? "beli (Long)" : "long"
  if (dir === "SHORT") return isId ? "jual (Short)" : "short"
  return isId ? "netral (Flat)" : "flat"
}

function humanizeDivergence(divNorm: string, isId: boolean): string {
  if (divNorm === "CONTRARIAN_BULLISH") return isId ? "contrarian bullish" : "contrarian bullish"
  if (divNorm === "CONTRARIAN_BEARISH") return isId ? "contrarian bearish" : "contrarian bearish"
  if (divNorm === "ALIGNED_BULLISH") return isId ? "searah bullish" : "aligned bullish"
  if (divNorm === "ALIGNED_BEARISH") return isId ? "searah bearish" : "aligned bearish"
  if (divNorm.includes("DISTRIB") || divNorm.includes("INST_BEAR") || divNorm.includes("SMART_SHORT")) {
    return isId ? "distribusi institusi" : "institutional distribution"
  }
  if (divNorm.includes("ACCUM") || divNorm.includes("INST_BULL") || divNorm.includes("SMART_LONG")) {
    return isId ? "akumulasi institusi" : "institutional accumulation"
  }
  return divNorm.toLowerCase().replace(/_/g, " ")
}

function humanizeWalkforward(wfNorm: string, isId: boolean): string {
  if (wfNorm === "UNDERPERFORMING") return isId ? "kinerja di bawah target" : "underperforming"
  if (wfNorm === "DECAYING") return isId ? "meluruh" : "decaying"
  return wfNorm.toLowerCase().replace(/_/g, " ")
}

export function resolveWatchDecisionConflict(
  input: WatchDecisionConflictInput
): WatchDecisionConflictResult {
  const sym = input.symbol.trim().toUpperCase()
  const groupNorm = inferDecisionAssetGroup(sym, input.assetGroup)
  const isCrypto = CRYPTO_SET.has(sym) || groupNorm === "CRYPTO"
  const isMetals = PRECIOUS_METALS_SET.has(sym)
  const isCoreRiskGroup = groupNorm === "INDICES" || groupNorm === "CRYPTO" || groupNorm === "ENERGY"

  const score20 = Number.isFinite(input.score20d) ? input.score20d : 0
  const scoreFast = resolveActionSheetFastScore(input)
  const verdictFastNorm = (input.verdictFast1_5d ?? input.verdict1_5d ?? "").trim().toUpperCase()
  const regimeScore =
    typeof input.regimeScore === "number" && Number.isFinite(input.regimeScore)
      ? input.regimeScore
      : null
  const deltaArZ =
    typeof input.systemicDeltaArZ === "number" && Number.isFinite(input.systemicDeltaArZ)
      ? input.systemicDeltaArZ
      : null
  const stretch =
    typeof input.stretch20Atr === "number" && Number.isFinite(input.stretch20Atr)
      ? input.stretch20Atr
      : null
  const vetos = input.hardVetos ?? {}
  const ebpVal = typeof vetos.ebpVal === "number" && Number.isFinite(vetos.ebpVal) ? vetos.ebpVal : null

  const v20Norm = (input.verdict20d ?? "").trim().toUpperCase()
  let direction: DecisionDirection =
    v20Norm === "TAILWIND"
      ? "LONG"
      : v20Norm === "HEADWIND"
        ? "SHORT"
        : v20Norm === "MIXED" || v20Norm === "NEUTRAL"
          ? "FLAT"
          : score20 >= NEUTRAL_SCORE_BAND
            ? "LONG"
            : score20 <= -NEUTRAL_SCORE_BAND
              ? "SHORT"
              : "FLAT"
  let rawScalar = direction === "FLAT" ? 0 : 1.0
  let horizonCap: DecisionHorizonCap = direction === "FLAT" ? "FLAT" : "20-60D"
  let vetoActive = false
  let stretchDowngraded = false
  const appliedRules: WatchDecisionRuleTrace[] = []

  if (direction === "FLAT") {
    appliedRules.push({
      ruleId: "NEUTRAL_20D_BAND",
      effect: "FLAT",
      scalarAfter: 0,
      detailEn: `20D IMPACT score (${score20.toFixed(0)}) is inside neutral band (-20..+20); stand aside.`,
      detailId: `Skor IMPACT 20D (${score20.toFixed(0)}) berada di zona netral (-20..+20); tunggu sinyal lebih tegas.`
    })
  }

  if (isCrypto && vetos.rq03CryptoVeto) {
    vetoActive = true
    rawScalar = 0
    direction = "FLAT"
    horizonCap = "FLAT"
    appliedRules.push({
      ruleId: "HARD_VETO_RQ03_CRYPTO",
      effect: "CAP_0.00X",
      scalarAfter: 0,
      detailEn: "RQ-03 Crypto macro risk veto active (Pillar F stress or G3 liquidity contraction); forced 0.00x.",
      detailId: "Veto makro kripto RQ-03 aktif (stres Pilar F atau kontraksi likuiditas G3); ukuran dipaksa 0,00×."
    })
  }

  if (!vetoActive && isMetals && vetos.bis1380GoldDashForCash && direction === "LONG") {
    vetoActive = true
    rawScalar = 0
    direction = "FLAT"
    horizonCap = "FLAT"
    appliedRules.push({
      ruleId: "HARD_VETO_BIS1380_DASH_FOR_CASH",
      effect: "CAP_0.00X",
      scalarAfter: 0,
      detailEn: "BIS WP 1380 dash-for-cash stress active; suspend new precious metals longs until liquidity stabilizes.",
      detailId: "Stres dash-for-cash BIS WP 1380 aktif; tunda entry long logam mulia sampai likuiditas stabil."
    })
  }

  if (
    !vetoActive &&
    isCoreRiskGroup &&
    direction === "LONG" &&
    vetos.cashDrainAlert &&
    (vetos.sofrScarcityGate || (regimeScore !== null && regimeScore < 0))
  ) {
    vetoActive = true
    rawScalar = 0
    direction = "FLAT"
    horizonCap = "FLAT"
    appliedRules.push({
      ruleId: "HARD_VETO_CASH_DRAIN_SOFR",
      effect: "CAP_0.00X",
      scalarAfter: 0,
      detailEn: "Cash-Drain alert compounded with SOFR scarcity or negative macro regime; long risk-on entries vetoed (0.00x).",
      detailId: "Peringatan Cash-Drain bergabung dengan kelangkaan SOFR atau rezim makro negatif; entry long risk-on diveto (0,00×)."
    })
  }

  if (
    !vetoActive &&
    (groupNorm === "INDICES" || groupNorm === "CRYPTO") &&
    direction === "LONG" &&
    vetos.ebpTailGuard &&
    ((ebpVal !== null && ebpVal >= 1.0) || (regimeScore !== null && regimeScore <= -0.5))
  ) {
    vetoActive = true
    rawScalar = 0
    direction = "FLAT"
    horizonCap = "FLAT"
    appliedRules.push({
      ruleId: "HARD_VETO_EBP_TAIL_RISK",
      effect: "CAP_0.00X",
      scalarAfter: 0,
      detailEn: "EBP tail-risk guard under acute credit stress or risk-off regime; long risk-on entries vetoed (0.00x).",
      detailId: "Gerbang risiko ekor EBP pada stres kredit akut atau rezim risk-off; entry long risk-on diveto (0,00×)."
    })
  }

  const dir20: -1 | 0 | 1 = direction === "LONG" ? 1 : direction === "SHORT" ? -1 : 0
  const dirCompass = resolveCompassDirection(
    sym,
    groupNorm,
    regimeScore,
    Boolean(vetos.metalsDefensiveOverlay)
  )
  const dirFast: -1 | 0 | 1 = verdictFastNorm.includes("BULL")
    ? 1
    : verdictFastNorm.includes("BEAR")
      ? -1
      : verdictFastNorm.includes("NEUTRAL")
        ? 0
        : scoreFast !== null
          ? scoreFast >= NEUTRAL_SCORE_BAND
            ? 1
            : scoreFast <= -NEUTRAL_SCORE_BAND
              ? -1
              : 0
          : 0

  if (rawScalar > 0) {
    const compassConflict = dirCompass !== 0 && dirCompass !== dir20
    const fastConflict = dirFast !== 0 && dirFast !== dir20

    if (compassConflict && fastConflict) {
      rawScalar = Math.min(rawScalar, 0.25)
      horizonCap = capHorizon(horizonCap, "1-5D")
      appliedRules.push({
        ruleId: "DUAL_COMPASS_FAST_CONFLICT_CAP_0_25",
        effect: "CAP_0.25X",
        scalarAfter: quantizeDecisionScalar(rawScalar),
        detailEn: `Both Macro Compass (${(regimeScore ?? 0).toFixed(2)}) and 1-5D Fast Bias oppose ${humanizeDirection(direction, false)} 20D bias; capped at 0.25x (1-5D).`,
        detailId: `Baik Kompas Makro (${(regimeScore ?? 0).toFixed(2)}) maupun Bias Cepat 1-5D berlawanan dengan bias 20D ${humanizeDirection(direction, true)}; dibatasi 0,25× (1-5D).`
      })
    } else if (fastConflict) {
      rawScalar = Math.min(rawScalar, 0.5)
      horizonCap = capHorizon(horizonCap, "5-20D")
      appliedRules.push({
        ruleId: "FAST_1_5D_CONFLICT_CAP_0_50",
        effect: "CAP_0.50X",
        scalarAfter: quantizeDecisionScalar(rawScalar),
        detailEn: `1-5D Fast Bias (${scoreFast !== null ? scoreFast.toFixed(0) : verdictFastNorm.toLowerCase()}) opposes 20D structural direction; capped at 0.50x (5-20D).`,
        detailId: `Bias Cepat 1-5D (${scoreFast !== null ? scoreFast.toFixed(0) : verdictFastNorm.toLowerCase()}) berlawanan dengan arah 20D; dibatasi 0,50× (5-20D).`
      })
    } else if (compassConflict) {
      rawScalar = Math.min(rawScalar, 0.5)
      horizonCap = capHorizon(horizonCap, "5-20D")
      appliedRules.push({
        ruleId: "COMPASS_REGIME_CONFLICT_CAP_0_50",
        effect: "CAP_0.50X",
        scalarAfter: quantizeDecisionScalar(rawScalar),
        detailEn: `Macro Compass (${(regimeScore ?? 0).toFixed(2)}) opposes ${humanizeDirection(direction, false)} 20D bias; capped at 0.50x (5-20D).`,
        detailId: `Kompas Makro (${(regimeScore ?? 0).toFixed(2)}) berlawanan dengan bias 20D ${humanizeDirection(direction, true)}; dibatasi 0,50× (5-20D).`
      })
    }
  }

  const divNorm = (input.divergenceClass ?? "").trim().toUpperCase()
  if (rawScalar > 0 && divNorm) {
    const instOpposes =
      (direction === "LONG" &&
        (divNorm === "CONTRARIAN_BEARISH" ||
          divNorm.includes("DISTRIB") ||
          divNorm.includes("INST_BEAR") ||
          divNorm.includes("SMART_SHORT"))) ||
      (direction === "SHORT" &&
        (divNorm === "CONTRARIAN_BULLISH" ||
          divNorm.includes("ACCUM") ||
          divNorm.includes("INST_BULL") ||
          divNorm.includes("SMART_LONG")))
    if (instOpposes) {
      rawScalar = Math.min(rawScalar, 0.5)
      horizonCap = capHorizon(horizonCap, "5-20D")
      appliedRules.push({
        ruleId: "INST_DIVERGENCE_CONFLICT_CAP_0_50",
        effect: "CAP_0.50X",
        scalarAfter: quantizeDecisionScalar(rawScalar),
        detailEn: `Institutional/Retail divergence (${humanizeDivergence(divNorm, false)}) opposes ${humanizeDirection(direction, false)}; capped at 0.50x.`,
        detailId: `Divergensi Institusi/Ritel (${humanizeDivergence(divNorm, true)}) berlawanan dengan arah ${humanizeDirection(direction, true)}; dibatasi 0,50×.`
      })
    }
  }

  if (rawScalar > 0 && isCrypto) {
    if (direction === "SHORT") {
      rawScalar = Math.min(rawScalar, 0.25)
      horizonCap = capHorizon(horizonCap, "1-5D")
      appliedRules.push({
        ruleId: "RQ03_CRYPTO_HEADWIND_SHORT_CAP_0_25",
        effect: "CAP_0.25X",
        scalarAfter: quantizeDecisionScalar(rawScalar),
        detailEn: "RQ-03 caps crypto headwind shorts at 0.25x maximum (1-5D).",
        detailId: "Aturan RQ-03 membatasi short headwind kripto maksimum 0,25× (1-5D)."
      })
    } else if (typeof input.cryptoVolScale === "number" && Number.isFinite(input.cryptoVolScale)) {
      const clampedVolScale = Math.max(0, input.cryptoVolScale)
      rawScalar = Math.min(rawScalar, clampedVolScale)
      appliedRules.push({
        ruleId: "RQ03_CRYPTO_VOL_SCALE_CAP",
        effect: `CAP_${clampedVolScale.toFixed(2)}X`,
        scalarAfter: quantizeDecisionScalar(rawScalar),
        detailEn: `RQ-03 crypto vol-target scale caps long exposure at ${clampedVolScale.toFixed(2)}x.`,
        detailId: `Skala target volatilitas kripto RQ-03 membatasi eksposur long maks ${clampedVolScale.toFixed(2)}×.`
      })
    }
  }

  if (rawScalar > 0 && isMetals && vetos.metalsDefensiveOverlay && direction === "SHORT") {
    rawScalar = Math.min(rawScalar, 0.25)
    appliedRules.push({
      ruleId: "RQ02_METALS_DEFENSIVE_SHORT_CAP_0_25",
      effect: "CAP_0.25X",
      scalarAfter: quantizeDecisionScalar(rawScalar),
      detailEn: "RQ-02 Metals Defensive Overlay caps precious metals shorts at 0.25x during credit/contraction stress.",
      detailId: "Overlay Defensif Logam Mulia RQ-02 membatasi short logam mulia maks 0,25× saat stres kredit/kontraksi."
    })
  }

  if (rawScalar > 0 && isCoreRiskGroup && direction === "LONG" && vetos.ebpTailGuard) {
    rawScalar = Math.min(rawScalar, 0.5)
    appliedRules.push({
      ruleId: "EBP_TAIL_RISK_CAP_0_50",
      effect: "CAP_0.50X",
      scalarAfter: quantizeDecisionScalar(rawScalar),
      detailEn: "Active EBP Tail Guard caps risk-on longs at 0.50x.",
      detailId: "Gerbang EBP Tail Guard aktif membatasi long risk-on maks 0,50×."
    })
  }

  if (
    rawScalar > 0 &&
    isCoreRiskGroup &&
    direction === "LONG" &&
    (vetos.cashDrainAlert || vetos.sofrScarcityGate)
  ) {
    const activeFlags = [
      vetos.cashDrainAlert ? "Cash-Drain" : null,
      vetos.sofrScarcityGate ? "SOFR Scarcity" : null
    ].filter((x): x is string => Boolean(x))
    rawScalar = Math.min(rawScalar, 0.5)
    appliedRules.push({
      ruleId: "LIQUIDITY_GATE_CAUTION_CAP_0_50",
      effect: "CAP_0.50X",
      scalarAfter: quantizeDecisionScalar(rawScalar),
      detailEn: `Active liquidity gate (${activeFlags.join(", ")}) caps risk-on longs at 0.50x.`,
      detailId: `Gerbang likuiditas aktif (${activeFlags.join(", ")}) membatasi long risk-on maks 0,50×.`
    })
  }

  const wfNorm = (input.walkforwardStatus ?? "").trim().toUpperCase()
  if (rawScalar > 0 && (wfNorm === "UNDERPERFORMING" || wfNorm === "DECAYING")) {
    rawScalar *= 0.5
    appliedRules.push({
      ruleId: "WALKFORWARD_DECAY_0_5X",
      effect: "HALVE_SCALAR",
      scalarAfter: quantizeDecisionScalar(rawScalar),
      detailEn: `Walk-forward audit status is ${humanizeWalkforward(wfNorm, false)}; applying mandatory 0.50x decay haircut.`,
      detailId: `Status audit walk-forward adalah ${humanizeWalkforward(wfNorm, true)}; menerapkan pemotongan decay wajib 0,50×.`
    })
  }

  if (rawScalar > 0 && deltaArZ !== null) {
    if (deltaArZ >= 1.5) {
      rawScalar *= 0.5
      horizonCap = capHorizon(horizonCap, "5-20D")
      appliedRules.push({
        ruleId: "SYSTEMIC_DELTA_AR_SEVERE_0_5X",
        effect: "HALVE_SCALAR",
        scalarAfter: quantizeDecisionScalar(rawScalar),
        detailEn: `Systemic Absorption Ratio ΔAR Z (${deltaArZ.toFixed(2)} >= 1.5) signals severe cross-asset coupling; applying 0.50x haircut.`,
        detailId: `Lonjakan Absorption Ratio ΔAR Z (${deltaArZ.toFixed(2)} >= 1,5) menandakan kopling sistemik berat; menerapkan pemotongan 0,50×.`
      })
    } else if (deltaArZ >= 1.0) {
      rawScalar *= 0.75
      horizonCap = capHorizon(horizonCap, "5-20D")
      appliedRules.push({
        ruleId: "SYSTEMIC_DELTA_AR_ELEVATED_0_75X",
        effect: "SCALE_0.75X",
        scalarAfter: quantizeDecisionScalar(rawScalar),
        detailEn: `Systemic Absorption Ratio ΔAR Z (${deltaArZ.toFixed(2)} >= 1.0) signals elevated cross-asset coupling; applying 0.75x haircut.`,
        detailId: `Absorption Ratio ΔAR Z (${deltaArZ.toFixed(2)} >= 1,0) menandakan kopling sistemik meningkat; menerapkan pemotongan 0,75×.`
      })
    }
  }

  const eventCautionActive = Boolean(input.eventWithin48hHighSigma)
  if (rawScalar > 0 && eventCautionActive) {
    rawScalar = Math.min(rawScalar, 0.5)
    horizonCap = capHorizon(horizonCap, "5-20D")
    appliedRules.push({
      ruleId: "HIGH_SIGMA_EVENT_48H_CAP",
      effect: "CAP_0.50X",
      scalarAfter: quantizeDecisionScalar(rawScalar),
      detailEn: "High-σ_J macro release within 48h; cap pre-event risk at 0.50x.",
      detailId: "Rilis makro ber-σ_J tinggi dalam <48 jam; batasi risiko pra-rilis maks 0,50×."
    })
  }

  const stretchedSameWay = stretch !== null && dir20 !== 0 && dir20 * stretch >= 2.0
  if (rawScalar > 0 && stretchedSameWay) {
    stretchDowngraded = true
    appliedRules.push({
      ruleId: "EXECUTION_STRETCH_WAIT_PULLBACK",
      effect: "WAIT_PULLBACK",
      scalarAfter: quantizeDecisionScalar(rawScalar),
      detailEn: `Price is too far from the 20D average (≥2 ATR, ${stretch!.toFixed(2)} ATR); downgraded to wait for pullback.`,
      detailId: `Harga terlalu jauh dari rata-rata 20D (≥2 ATR, ${stretch!.toFixed(2)} ATR); diturunkan ke tunggu pullback.`
    })
  }

  const scalar = quantizeDecisionScalar(rawScalar)

  let bucket: DecisionActionBucket = "FLAT_VETOED"
  if (vetoActive || direction === "FLAT" || scalar === 0) {
    bucket = "FLAT_VETOED"
    horizonCap = "FLAT"
  } else if (stretchDowngraded) {
    bucket = "WAIT_PULLBACK"
  } else if (direction === "LONG") {
    bucket = "TOP_LONGS"
  } else {
    bucket = "TOP_SHORTS"
  }

  if (appliedRules.length === 0) {
    appliedRules.push({
      ruleId: "FULL_CONFLUENCE_ALIGNED",
      effect: "ALLOW_1.00X",
      scalarAfter: 1.0,
      detailEn: `Full confluence across Macro Compass, 20D IMPACT (${score20.toFixed(0)}), and 1-5D tactical flow; 1.00x authorized.`,
      detailId: `Konfluensi penuh antara Kompas Makro, IMPACT 20D (${score20.toFixed(0)}), dan arus taktis 1-5D; 1,00× disetujui.`
    })
  }

  const primaryRule = appliedRules[appliedRules.length - 1]!
  const rationaleEn = appliedRules.map((r) => r.detailEn).join(" ")
  const rationaleId = appliedRules.map((r) => r.detailId).join(" ")

  return {
    symbol: sym,
    direction: bucket === "FLAT_VETOED" ? "FLAT" : direction,
    bucket,
    scalar,
    horizonCap,
    primaryRuleId: primaryRule.ruleId,
    vetoActive,
    stretchDowngraded,
    eventCautionActive,
    appliedRules,
    rationaleEn,
    rationaleId
  }
}
