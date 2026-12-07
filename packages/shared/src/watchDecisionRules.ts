export type DecisionScalarTier = 0 | 0.25 | 0.5 | 0.75 | 1.0
export type DecisionHorizonCap = "FLAT" | "1-5D" | "5-20D" | "20-60D"
export type DecisionActionBucket = "TOP_LONGS" | "TOP_SHORTS" | "WAIT_PULLBACK" | "FLAT_VETOED"
export type DecisionDirection = "LONG" | "SHORT" | "FLAT"

export interface DecisionHardVetos {
  readonly rq03CryptoVeto?: boolean
  readonly ebpTailGuard?: boolean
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
  readonly score1_5d?: number | null
  readonly verdict1_5d?: string | null
  readonly divergenceClass?: string | null
  readonly systemicDeltaArZ?: number | null
  readonly walkforwardStatus?: string | null
  readonly stretch20Atr?: number | null
  readonly eventWithin48hHighSigma?: boolean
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
  readonly score1_5d: number | null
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
export const WATCH_RISK_ON_ASSETS = new Set<string>([
  "ES1",
  "NQ1",
  "YM1",
  "BTCUSD",
  "ETHUSD",
  "SOLUSD",
  "HG1",
  "CL1",
  "BZ1",
  "AUDUSD",
  "NZDUSD",
  "AUDJPY",
  "NZDJPY",
  "CADJPY",
  "EURJPY",
  "GBPJPY",
  "AUDCHF",
  "NZDCHF",
  "CADCHF"
])
const RISK_ON_SET = WATCH_RISK_ON_ASSETS
const PRECIOUS_METALS_SET = new Set(["XAUUSD", "XAGUSD"])
const SAFE_HAVEN_USD_SET = new Set(["DXY"])

const SCALAR_STEPS: readonly DecisionScalarTier[] = [0, 0.25, 0.5, 0.75, 1.0]

export function quantizeDecisionScalar(raw: number): DecisionScalarTier {
  if (!Number.isFinite(raw) || raw <= 0) return 0
  if (raw >= 1) return 1.0
  let best: DecisionScalarTier = 0
  for (const step of SCALAR_STEPS) {
    if (step <= raw + 1e-9) best = step
  }
  return best
}

function stepDownScalar(current: DecisionScalarTier, steps: number): DecisionScalarTier {
  const idx = SCALAR_STEPS.indexOf(current)
  const nextIdx = Math.max(0, idx - steps)
  return SCALAR_STEPS[nextIdx]!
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
  const isCrypto =
    CRYPTO_SET.has(sym) || (input.assetGroup ?? "").trim().toUpperCase() === "CRYPTO"
  const isRiskOn = RISK_ON_SET.has(sym)
  const isMetals = PRECIOUS_METALS_SET.has(sym)
  const isUsdHaven = SAFE_HAVEN_USD_SET.has(sym)

  const score20 = Number.isFinite(input.score20d) ? input.score20d : 0
  const scoreFast =
    typeof input.score1_5d === "number" && Number.isFinite(input.score1_5d)
      ? input.score1_5d
      : null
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

  let direction: DecisionDirection =
    score20 >= 15 ? "LONG" : score20 <= -15 ? "SHORT" : "FLAT"
  let scalar: DecisionScalarTier = direction === "FLAT" ? 0 : 1.0
  let horizonCap: DecisionHorizonCap = direction === "FLAT" ? "FLAT" : "20-60D"
  let vetoActive = false
  let stretchDowngraded = false
  const appliedRules: WatchDecisionRuleTrace[] = []

  if (direction === "FLAT") {
    appliedRules.push({
      ruleId: "NEUTRAL_20D_BAND",
      effect: "FLAT",
      scalarAfter: 0,
      detailEn: `20D IMPACT score (${score20.toFixed(0)}) is inside neutral band (-15..+15); stand aside.`,
      detailId: `Skor IMPACT 20D (${score20.toFixed(0)}) berada di zona netral (-15..+15); tunggu sinyal lebih tegas.`
    })
  }

  if (isCrypto && vetos.rq03CryptoVeto) {
    vetoActive = true
    scalar = 0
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
    scalar = 0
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

  if (!vetoActive && isMetals && vetos.metalsDefensiveOverlay && direction === "SHORT") {
    vetoActive = true
    scalar = 0
    direction = "FLAT"
    horizonCap = "FLAT"
    appliedRules.push({
      ruleId: "HARD_VETO_RQ02_METALS_DEFENSIVE",
      effect: "CAP_0.00X",
      scalarAfter: 0,
      detailEn: "RQ-02 Metals Defensive Overlay suppresses symmetric short signals during credit/contraction stress.",
      detailId: "Overlay Defensif Logam Mulia RQ-02 memblokir sinyal short saat stres kredit/kontraksi."
    })
  }

  if (
    !vetoActive &&
    isRiskOn &&
    direction === "LONG" &&
    (vetos.ebpTailGuard || vetos.cashDrainAlert || vetos.sofrScarcityGate)
  ) {
    const activeFlags = [
      vetos.ebpTailGuard ? "EBP Tail Guard" : null,
      vetos.cashDrainAlert ? "Cash-Drain" : null,
      vetos.sofrScarcityGate ? "SOFR Scarcity" : null
    ].filter((x): x is string => Boolean(x))

    if (vetos.ebpTailGuard && (vetos.cashDrainAlert || vetos.sofrScarcityGate)) {
      vetoActive = true
      scalar = 0
      direction = "FLAT"
      horizonCap = "FLAT"
      appliedRules.push({
        ruleId: "HARD_VETO_COMPOUND_PLUMBING_CREDIT",
        effect: "CAP_0.00X",
        scalarAfter: 0,
        detailEn: `Compound macro risk gates active (${activeFlags.join(" + ")}); long risk-on entries vetoed (0.00x).`,
        detailId: `Gerbang risiko makro gabungan aktif (${activeFlags.join(" + ")}); entry long risk-on diveto (0,00×).`
      })
    } else {
      scalar = quantizeDecisionScalar(Math.min(scalar, 0.25))
      horizonCap = capHorizon(horizonCap, "1-5D")
      appliedRules.push({
        ruleId: "RISK_GATE_SINGLE_CAP",
        effect: "CAP_0.25X",
        scalarAfter: scalar,
        detailEn: `Active macro risk gate (${activeFlags.join(", ")}) caps risk-on longs at 0.25x and 1-5D horizon.`,
        detailId: `Gerbang risiko makro aktif (${activeFlags.join(", ")}) membatasi long risk-on maks 0,25× (horizon 1-5D).`
      })
    }
  }

  if (scalar > 0 && regimeScore !== null) {
    const compassConflicts =
      (isRiskOn && direction === "LONG" && regimeScore <= -0.5) ||
      (isRiskOn && direction === "SHORT" && regimeScore >= 0.5) ||
      (isUsdHaven && direction === "LONG" && regimeScore >= 0.5) ||
      (isUsdHaven && direction === "SHORT" && regimeScore <= -0.5)

    if (compassConflicts) {
      scalar = quantizeDecisionScalar(Math.min(scalar, 0.5))
      horizonCap = capHorizon(horizonCap, "5-20D")
      appliedRules.push({
        ruleId: "COMPASS_VS_IMPACT_CONFLICT",
        effect: "CAP_0.50X",
        scalarAfter: scalar,
        detailEn: `Macro Compass (${regimeScore.toFixed(2)}) opposes ${humanizeDirection(direction, false)} 20D bias; capped at 0.50x (5-20D).`,
        detailId: `Kompas Makro (${regimeScore.toFixed(2)}) berlawanan dengan bias 20D ${humanizeDirection(direction, true)}; dibatasi 0,50× (5-20D).`
      })
    }
  }

  if (scalar > 0 && scoreFast !== null) {
    const fastOpposes =
      (direction === "LONG" && scoreFast <= -15) ||
      (direction === "SHORT" && scoreFast >= 15)
    const fastWeak = Math.abs(scoreFast) < 15

    if (fastOpposes) {
      scalar = stepDownScalar(scalar, 1)
      horizonCap = capHorizon(horizonCap, "5-20D")
      appliedRules.push({
        ruleId: "HORIZON_20D_VS_FAST_1_5D_DIVERGENCE",
        effect: "STEP_DOWN_0.25X",
        scalarAfter: scalar,
        detailEn: `1-5D Fast Bias (${scoreFast.toFixed(0)}) opposes 20D structural direction; trim size and wait pullback confirmation.`,
        detailId: `Bias Cepat 1-5D (${scoreFast.toFixed(0)}) berlawanan dengan arah 20D; kurangi ukuran dan tunggu konfirmasi pullback.`
      })
    } else if (fastWeak && scalar === 1.0) {
      scalar = 0.75
      appliedRules.push({
        ruleId: "FAST_1_5D_NEUTRAL_CONFIRMATION",
        effect: "CAP_0.75X",
        scalarAfter: scalar,
        detailEn: "1-5D Fast Bias is neutral; cap initial entry at 0.75x until short-term momentum aligns.",
        detailId: "Bias Cepat 1-5D masih netral; batasi entry awal di 0,75× hingga momentum jangka pendek searah."
      })
    }
  }

  const divNorm = (input.divergenceClass ?? "").trim().toUpperCase()
  if (scalar > 0 && divNorm) {
    const instOpposes =
      (direction === "LONG" &&
        (divNorm.includes("DISTRIB") || divNorm.includes("INST_BEAR") || divNorm.includes("SMART_SHORT"))) ||
      (direction === "SHORT" &&
        (divNorm.includes("ACCUM") || divNorm.includes("INST_BULL") || divNorm.includes("SMART_LONG")))
    if (instOpposes) {
      scalar = stepDownScalar(scalar, 1)
      horizonCap = capHorizon(horizonCap, "5-20D")
      appliedRules.push({
        ruleId: "INST_RETAIL_DIVERGENCE_PENALTY",
        effect: "STEP_DOWN_0.25X",
        scalarAfter: scalar,
        detailEn: `Institutional/Retail divergence (${humanizeDivergence(divNorm, false)}) opposes ${humanizeDirection(direction, false)}; reduced scalar by one tier.`,
        detailId: `Divergensi Institusi/Ritel (${humanizeDivergence(divNorm, true)}) berlawanan dengan arah ${humanizeDirection(direction, true)}; skala diturunkan satu tingkat.`
      })
    }
  }

  if (scalar > 0 && deltaArZ !== null && deltaArZ > 1.0) {
    scalar = quantizeDecisionScalar(Math.min(scalar, 0.5))
    horizonCap = capHorizon(horizonCap, "5-20D")
    appliedRules.push({
      ruleId: "SYSTEMIC_ABSORPTION_SPIKE",
      effect: "CAP_0.50X",
      scalarAfter: scalar,
      detailEn: `Systemic Absorption Ratio ΔAR Z (${deltaArZ.toFixed(2)} > 1.0) signals tight cross-asset coupling; capped at 0.50x.`,
      detailId: `Lonjakan Absorption Ratio ΔAR Z (${deltaArZ.toFixed(2)} > 1,0) menandakan kopling sistemik tinggi; dibatasi 0,50×.`
    })
  }

  const wfNorm = (input.walkforwardStatus ?? "").trim().toUpperCase()
  if (scalar > 0 && (wfNorm === "UNDERPERFORMING" || wfNorm === "DECAYING")) {
    scalar = quantizeDecisionScalar(scalar * 0.5)
    appliedRules.push({
      ruleId: "WALKFORWARD_DECAY_HAIRCUT",
      effect: "HALVE_SCALAR",
      scalarAfter: scalar,
      detailEn: `Walk-forward audit status is ${humanizeWalkforward(wfNorm, false)}; applying mandatory 0.50x decay haircut.`,
      detailId: `Status audit walk-forward adalah ${humanizeWalkforward(wfNorm, true)}; menerapkan pemotongan decay wajib 0,50×.`
    })
  }

  const stretchedSameWay =
    stretch !== null &&
    ((direction === "LONG" && stretch >= 2.0) || (direction === "SHORT" && stretch <= -2.0))
  if (scalar > 0 && stretchedSameWay) {
    stretchDowngraded = true
    scalar = quantizeDecisionScalar(Math.min(scalar, 0.5))
    appliedRules.push({
      ruleId: "EXECUTION_STRETCH_WAIT_PULLBACK",
      effect: "WAIT_PULLBACK",
      scalarAfter: scalar,
      detailEn: `Price is too far from the 20D average (≥2 ATR, ${stretch!.toFixed(2)} ATR); downgraded to wait for pullback.`,
      detailId: `Harga terlalu jauh dari rata-rata 20D (≥2 ATR, ${stretch!.toFixed(2)} ATR); diturunkan ke tunggu pullback.`
    })
  }

  const eventCautionActive = Boolean(input.eventWithin48hHighSigma)
  if (scalar > 0 && eventCautionActive) {
    scalar = quantizeDecisionScalar(Math.min(scalar, 0.5))
    horizonCap = capHorizon(horizonCap, "1-5D")
    appliedRules.push({
      ruleId: "HIGH_SIGMA_EVENT_48H_CAP",
      effect: "CAP_0.50X",
      scalarAfter: scalar,
      detailEn: "High-σ_J macro release within 48h; cap pre-event risk at 0.50x.",
      detailId: "Rilis makro ber-σ_J tinggi dalam <48 jam; batasi risiko pra-rilis maks 0,50×."
    })
  }

  if (isCrypto && direction === "SHORT" && scalar > 0.25) {
    scalar = 0.25
    appliedRules.push({
      ruleId: "RQ03_CRYPTO_SHORT_MAX_0.25X",
      effect: "CAP_0.25X",
      scalarAfter: 0.25,
      detailEn: "RQ-03 caps crypto headwind shorts at 0.25x maximum.",
      detailId: "Aturan RQ-03 membatasi short headwind kripto maksimum 0,25×."
    })
  }

  let bucket: DecisionActionBucket = "FLAT_VETOED"
  if (vetoActive || direction === "FLAT" || scalar === 0) {
    bucket = "FLAT_VETOED"
    horizonCap = "FLAT"
  } else if (
    stretchDowngraded ||
    appliedRules.some((r) => r.ruleId === "HORIZON_20D_VS_FAST_1_5D_DIVERGENCE")
  ) {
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

  const primaryRule = appliedRules[0]!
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
