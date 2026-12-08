import { describe, it } from "node:test"
import assert from "node:assert/strict"
import {
  FREQ_STALENESS_SLA_DAYS,
  TIER_A_METRIC_KEYS,
  checkMetricStaleness,
  generateLiveVerdict,
  inferMetricPolarity
} from "./watchVerdicts.ts"
import { normalizeMetricKey } from "./watchVerdictsTypes.ts"

describe("watchVerdicts staleness and min-obs guards", () => {
  it("enforces D:7d, W:18d, M:80d, Q:200d staleness SLA thresholds", () => {
    assert.equal(FREQ_STALENESS_SLA_DAYS.D, 7)
    assert.equal(FREQ_STALENESS_SLA_DAYS.W, 18)
    assert.equal(FREQ_STALENESS_SLA_DAYS.M, 80)
    assert.equal(FREQ_STALENESS_SLA_DAYS.Q, 200)

    const fresh = checkMetricStaleness("2026-11-28", "D", "id", "2026-12-03T10:00:00Z")
    assert.equal(fresh.isStale, false)
    assert.equal(fresh.warning, null)

    const staleDaily = checkMetricStaleness("2026-11-20", "D", "id", "2026-12-03T10:00:00Z")
    assert.equal(staleDaily.isStale, true)
    assert.ok(staleDaily.warning && staleDaily.warning.includes("2026-11-20"))

    const staleMonthly = checkMetricStaleness("2026-08-01", "M", "en", "2026-12-03T10:00:00Z")
    assert.equal(staleMonthly.isStale, true)
    assert.ok(staleMonthly.warning && staleMonthly.warning.includes("80-day SLA"))

    const freshQuarterly = checkMetricStaleness("2026-07-01", "Q", "en", "2026-12-03T10:00:00Z")
    assert.equal(freshQuarterly.isStale, false)
  })

  it("omits z-score and percentile clauses when nObs < 0.8 * minObsWindow", () => {
    const res = generateLiveVerdict({
      metricId: "FRED:DFII10",
      lang: "id",
      value: 2.15,
      unit: "%",
      asOf: "2026-12-02",
      nowUtc: "2026-12-03T10:00:00Z",
      freq: "D",
      delta: 0.14,
      deltaWindowLabel: "20h",
      zScore: 1.85,
      percentile: 92,
      nObs: 500,
      minObsWindow: 1260
    })
    assert.equal(res.tier, "A")
    assert.ok(res.minObsNote !== null)
    assert.equal(res.headline.includes("persentil"), false)
    assert.equal(res.headline.includes("1,85"), false)
    assert.ok(res.headline.includes("2,15%"))
  })
})

describe("watchVerdicts Tier A flagship rules bilingual output", () => {
  it("generates accurate bilingual verdicts for Macro Overview, Asset Impact, DFII10, and SOFR-IORB", () => {
    assert.ok(TIER_A_METRIC_KEYS.length >= 25)

    const macroId = generateLiveVerdict({
      metricId: "macro_regime",
      lang: "id",
      value: -0.45,
      unit: "score",
      asOf: "2026-12-02",
      nowUtc: "2026-12-03T10:00:00Z",
      freq: "D",
      delta: -0.12,
      deltaWindowLabel: "20h",
      state: "Stagflation (growth↓ inflation↑)",
      extra: {
        quadrant: "Stagflation (growth↓ inflation↑)",
        strongestPillar: "Pilar E (Likuiditas)",
        weakestPillar: "Pilar B (Real Yield)"
      }
    })
    assert.equal(macroId.tier, "A")
    assert.equal(macroId.severity, "watch")
    assert.ok(macroId.headline.includes("Risk-Off"))
    assert.ok(macroId.headline.includes("Pilar E"))
    assert.ok(macroId.watchNextId.length >= 20)
    assert.ok(macroId.watchNextEn.length >= 20)

    const assetEn = generateLiveVerdict({
      metricId: "asset_impact",
      lang: "en",
      value: 48,
      unit: "score",
      asOf: "2026-12-02",
      nowUtc: "2026-12-03T10:00:00Z",
      freq: "D",
      delta: 1.4,
      deltaWindowLabel: "5d",
      state: "TAILWIND",
      simulationMeta: {
        isCustom: true,
        presetLabel: "Custom 60d",
        baselineValue: "+18 MIXED",
        riskGateOverridden: true
      },
      extra: {
        symbol: "XAUUSD",
        price: 2685,
        fastScore: 35,
        topDriverLabel: "10Y Real Yield",
        topDriverSharePct: 41
      }
    })
    assert.equal(assetEn.tier, "A")
    assert.equal(assetEn.severity, "opportunity")
    assert.ok(assetEn.headline.includes("XAUUSD"))
    assert.ok(assetEn.headline.includes("TAILWIND"))
    assert.ok(assetEn.headline.includes("41% R²"))
    assert.ok(assetEn.simulationNote && assetEn.simulationNote.includes("+18 MIXED"))
    assert.ok(assetEn.simulationNote && assetEn.simulationNote.includes("PIT Risk Gate Overridden"))

    const dfiiId = generateLiveVerdict({
      metricId: "FRED:DFII10",
      lang: "id",
      value: 2.15,
      unit: "%",
      asOf: "2026-12-02",
      nowUtc: "2026-12-03T10:00:00Z",
      freq: "D",
      delta: 0.14,
      deltaWindowLabel: "20h",
      percentile: 88
    })
    assert.equal(dfiiId.tier, "A")
    assert.equal(dfiiId.severity, "stress")
    assert.ok(dfiiId.headline.includes("2,15%"))
    assert.ok(dfiiId.headline.includes("persentil ke-88"))
    assert.ok(dfiiId.headline.includes("+14 bp"))

    const sofrEn = generateLiveVerdict({
      metricId: "SOFR_IORB",
      lang: "en",
      value: 11.0,
      unit: "bp",
      asOf: "2026-12-02",
      nowUtc: "2026-12-03T10:00:00Z",
      freq: "D",
      delta: 6.0,
      deltaWindowLabel: "5d"
    })
    assert.equal(sofrEn.tier, "A")
    assert.equal(sofrEn.severity, "watch")
    assert.ok(sofrEn.headline.includes("+11.0 bp"))
    assert.ok(sofrEn.headline.includes("+8 bp"))
  })

  it("covers all flagship Tier A metrics without analogies or empty headlines", () => {
    const sampleMetrics = [
      { metricId: "FRED:DGS2", value: 4.35, unit: "%", delta: 0.12 },
      { metricId: "FRED:T10Y3M", value: -0.25, unit: "%", delta: -0.1 },
      { metricId: "NYFED:MCT", value: 2.8, unit: "%", delta: 0.1 },
      { metricId: "FRED:CFNAIMA3", value: -0.2, unit: "index", delta: -0.05 },
      { metricId: "FRED:SAHMREALTIME", value: 0.53, unit: "pp", delta: 0.1 },
      { metricId: "FRED:ICSA", value: 270000, unit: "k", delta: 20000 },
      { metricId: "NET_LIQUIDITY", value: 6.1, unit: "usd_t", delta: -45 },
      { metricId: "NYFED:SRF_TOTAL", value: 14.5, unit: "usd_b", delta: 8 },
      { metricId: "FRED:BAMLH0A0HYM2", value: 4.8, unit: "%", delta: 0.35 },
      { metricId: "FEDBOARD:EBP", value: 0.62, unit: "pp", delta: 0.18 },
      { metricId: "FEDBOARD:FCIG_3YR", value: 0.45, unit: "pp", delta: 0.25 },
      { metricId: "FRED:ANFCI", value: 0.35, unit: "index", delta: 0.12 },
      { metricId: "VIX_TERM", value: 1.06, unit: "ratio", delta: 0.12 },
      { metricId: "YAHOO:MOVE", value: 122, unit: "index", delta: 18 },
      { metricId: "CBOE:SKEW", value: 152, unit: "index", delta: 6 },
      { metricId: "CVOL_SKEW", value: -2.1, unit: "index", delta: -0.5 },
      { metricId: "YIELD_DIFF_2Y", value: 185, unit: "bp", delta: 16 },
      { metricId: "COPPER_GOLD", value: 1.65, unit: "index", delta: 4.2 },
      { metricId: "COT_Z", value: 2.1, unit: "z", delta: 0.4 },
      { metricId: "ETF_FLOW", value: 320, unit: "usd_m", delta: null },
      { metricId: "CME_VOI", value: 4.5, unit: "%", delta: null, state: "NEW_LONGS" },
      { metricId: "OPTIONS_PCR", value: 1.45, unit: "ratio", delta: null },
      { metricId: "CRYPTO_FUNDING", value: 0.075, unit: "%", delta: null },
      { metricId: "FINRA_SHORT", value: 61.2, unit: "%", delta: 3.1 },
      { metricId: "TREASURY_AUCTION", value: 2.18, unit: "ratio", delta: null }
    ]

    for (const lang of ["id", "en"] as const) {
      for (const m of sampleMetrics) {
        const res = generateLiveVerdict({
          metricId: m.metricId,
          lang,
          value: m.value,
          unit: m.unit,
          asOf: "2026-12-02",
          nowUtc: "2026-12-03T10:00:00Z",
          freq: "D",
          delta: m.delta,
          deltaWindowLabel: lang === "id" ? "20h" : "20d",
          zScore: 1.3,
          percentile: 85,
          state: m.state ?? null
        })
        assert.equal(res.tier, "A", `Expected Tier A for ${m.metricId}`)
        assert.ok(res.headline.length >= 25, `Headline too short for ${m.metricId} (${lang})`)
        assert.ok(res.watchNextId.length >= 20, `watchNextId too short for ${m.metricId} (${lang})`)
        assert.ok(res.watchNextEn.length >= 20, `watchNextEn too short for ${m.metricId} (${lang})`)
      }
    }
  })

  it("provides deterministic Tier B fallback for arbitrary catalog series", () => {
    const resId = generateLiveVerdict({
      metricId: "EODHD:BDI",
      label: "Baltic Dry Index",
      block: "D",
      lang: "id",
      value: 1920,
      unit: "index",
      asOf: "2026-12-02",
      nowUtc: "2026-12-03T10:00:00Z",
      freq: "D",
      delta: 140,
      deltaWindowLabel: "20h",
      percentile: 86
    })
    assert.equal(resId.tier, "B")
    assert.equal(resId.severity, "opportunity")
    assert.ok(resId.headline.includes("Baltic Dry Index"))
    assert.ok(resId.headline.includes("persentil ke-86"))
    assert.ok(resId.watchNextId.length >= 20)
    assert.ok(resId.watchNextEn.length >= 20)

    const resEn = generateLiveVerdict({
      metricId: "FRED:DRTSCILM",
      label: "SLOOS Tightening C&I Loans",
      block: "F",
      lang: "en",
      value: 28.4,
      unit: "%",
      asOf: "2026-11-15",
      nowUtc: "2026-12-03T10:00:00Z",
      freq: "Q",
      delta: 6.2,
      deltaWindowLabel: "1Q",
      zScore: 1.4
    })
    assert.equal(resEn.tier, "B")
    assert.equal(resEn.severity, "stress")
    assert.equal(resEn.staleWarning, null)
    assert.ok(resEn.headline.includes("SLOOS Tightening C&I Loans"))
    assert.ok(resEn.watchNextId.length >= 20)
    assert.ok(resEn.watchNextEn.length >= 20)
  })

  it("does not route raw price-index levels PCEPILFE/CPIAUCSL to INFLATION_CORE and matches YoY/rate metrics", () => {
    assert.notEqual(normalizeMetricKey("FRED:PCEPILFE"), "INFLATION_CORE")
    assert.notEqual(normalizeMetricKey("FRED:CPIAUCSL"), "INFLATION_CORE")
    assert.notEqual(normalizeMetricKey("PCEPILFE"), "INFLATION_CORE")
    assert.notEqual(normalizeMetricKey("CPIAUCSL"), "INFLATION_CORE")

    assert.equal(normalizeMetricKey("FRED:PCEPILFE_YOY"), "INFLATION_CORE")
    assert.equal(normalizeMetricKey("CPIAUCSL_YOY"), "INFLATION_CORE")
    assert.equal(normalizeMetricKey("FRED:T5YIE"), "INFLATION_CORE")
    assert.equal(normalizeMetricKey("FRED:T10YIE"), "INFLATION_CORE")
    assert.equal(normalizeMetricKey("FRED:MICH"), "INFLATION_CORE")
    assert.equal(normalizeMetricKey("NYFED:MCT"), "INFLATION_CORE")
    assert.equal(normalizeMetricKey("FRED:DALLAS_TRIM_12M"), "INFLATION_CORE")

    const rawPce = generateLiveVerdict({
      metricId: "FRED:PCEPILFE",
      label: "Core PCE Price Index",
      block: "C",
      lang: "en",
      value: 124.5,
      unit: "index",
      asOf: "2026-12-01",
      nowUtc: "2026-12-03T10:00:00Z",
      freq: "M",
      delta: 0.3,
      deltaWindowLabel: "1m"
    })
    assert.equal(rawPce.tier, "B")
    assert.equal(rawPce.headline.includes("124.50%"), false)
    assert.ok(rawPce.headline.includes("124.5"))

    const yoyPce = generateLiveVerdict({
      metricId: "FRED:PCEPILFE_YOY",
      label: "Core PCE YoY",
      lang: "en",
      value: 3.15,
      unit: "%",
      asOf: "2026-12-01",
      nowUtc: "2026-12-03T10:00:00Z",
      freq: "M",
      delta: 0.1,
      deltaWindowLabel: "1m"
    })
    assert.equal(yoyPce.tier, "A")
    assert.equal(yoyPce.severity, "stress")
    assert.ok(yoyPce.headline.includes("3.15%"))
  })

  it("normalizes $M liquidity inputs to $B before applying >15B / <-25B verdict thresholds", () => {
    const flatMillions = generateLiveVerdict({
      metricId: "NET_LIQUIDITY",
      lang: "en",
      value: 6_100_000,
      unit: "usd_b",
      asOf: "2026-12-02",
      nowUtc: "2026-12-03T10:00:00Z",
      freq: "W",
      delta: -10_000,
      deltaWindowLabel: "4w"
    })
    assert.equal(flatMillions.tier, "A")
    assert.equal(flatMillions.severity, "calm")
    assert.ok(flatMillions.headline.includes("$6100.0B"))
    assert.ok(flatMillions.headline.includes("−10B"))
    assert.equal(flatMillions.headline.includes("10000"), false)

    const expandMillions = generateLiveVerdict({
      metricId: "NET_LIQUIDITY",
      lang: "en",
      value: 6_120_000,
      unit: "usd_m",
      asOf: "2026-12-02",
      nowUtc: "2026-12-03T10:00:00Z",
      freq: "W",
      delta: 20_000,
      deltaWindowLabel: "4w"
    })
    assert.equal(expandMillions.severity, "opportunity")
    assert.ok(expandMillions.headline.includes("+20B"))

    const drainMillions = generateLiveVerdict({
      metricId: "FRED:WALCL",
      lang: "en",
      value: 6_800_000,
      unit: "usd_m",
      asOf: "2026-12-02",
      nowUtc: "2026-12-03T10:00:00Z",
      freq: "W",
      delta: -40_000,
      deltaWindowLabel: "4w"
    })
    assert.equal(drainMillions.severity, "stress")
    assert.ok(drainMillions.headline.includes("−40B"))
  })

  it("enforces Wave A/B/C polarity, scaling, cutoffs, and humanized copy across verdicts", () => {
    const stressIds = [
      "SAHMREALTIME",
      "U6RATE",
      "JTSLDR",
      "DEBT_TOTAL",
      "TGA_DAILY",
      "RRPONTSYD",
      "SRF_TOTAL",
      "REPO_DVP_RATE",
      "AUCTION_10Y_DEALER_PCT",
      "FCIG_3YR",
      "HHDC_DQ90",
      "ANXIOUS",
      "VXNCLS",
      "GVZCLS",
      "OVXCLS",
      "MORTGAGE30US"
    ]
    for (const metricId of stressIds) {
      assert.equal(
        inferMetricPolarity({
          metricId,
          block: "D",
          lang: "en",
          value: 10,
          unit: "%",
          asOf: "2026-12-02",
          freq: "D",
          delta: 1,
          deltaWindowLabel: "20d"
        }),
        "higher_tighter",
        `Expected higher_tighter polarity for ${metricId}`
      )
    }

    const u6Spike = generateLiveVerdict({
      metricId: "FRED:U6RATE",
      label: "U-6 Unemployment",
      block: "D",
      lang: "en",
      value: 8.5,
      unit: "%",
      asOf: "2026-12-02",
      nowUtc: "2026-12-03T10:00:00Z",
      freq: "M",
      delta: 0.4,
      deltaWindowLabel: "1m",
      percentile: 90
    })
    assert.equal(u6Spike.severity, "stress")

    const icsaSmallDelta = generateLiveVerdict({
      metricId: "FRED:ICSA",
      lang: "en",
      value: 215_000,
      unit: "k",
      asOf: "2026-12-02",
      nowUtc: "2026-12-03T10:00:00Z",
      freq: "W",
      delta: 400,
      deltaWindowLabel: "1w"
    })
    assert.equal(icsaSmallDelta.severity, "calm")
    assert.ok(icsaSmallDelta.headline.includes("215K"))
    assert.equal(icsaSmallDelta.headline.includes("+400K"), false)

    const ycEn = generateLiveVerdict({
      metricId: "YC:2S10S",
      lang: "en",
      value: 0.35,
      unit: "%",
      asOf: "2026-12-02",
      nowUtc: "2026-12-03T10:00:00Z",
      freq: "D",
      delta: 0.02,
      deltaWindowLabel: "20d"
    })
    assert.ok(ycEn.headline.includes("2s10s Yield Curve"))
    assert.equal(ycEn.headline.includes("Kurva"), false)

    const t10yie = generateLiveVerdict({
      metricId: "FRED:T10YIE",
      label: "10Y Breakeven Inflation",
      lang: "en",
      value: 2.42,
      unit: "%",
      asOf: "2026-12-02",
      nowUtc: "2026-12-03T10:00:00Z",
      freq: "D",
      delta: 0.01,
      deltaWindowLabel: "20d"
    })
    assert.equal(t10yie.severity, "calm")

    const srfRawUsdSmall = generateLiveVerdict({
      metricId: "NYFED:SRF_TOTAL",
      lang: "en",
      value: 500_000_000,
      unit: "usd",
      asOf: "2026-12-02",
      nowUtc: "2026-12-03T10:00:00Z",
      freq: "D",
      delta: 100_000_000,
      deltaWindowLabel: "5d"
    })
    assert.equal(srfRawUsdSmall.severity, "calm")
    assert.ok(srfRawUsdSmall.headline.includes("$0.5B"))

    const tbillWeak = generateLiveVerdict({
      metricId: "TREASURY_AUCTION",
      lang: "en",
      value: 2.7,
      unit: "ratio",
      asOf: "2026-12-02",
      nowUtc: "2026-12-03T10:00:00Z",
      freq: "W",
      delta: null,
      deltaWindowLabel: "1w",
      percentile: 15,
      extra: { tenor: "4-Week Bill" }
    })
    assert.equal(tbillWeak.severity, "stress")

    const fundingCrowded = generateLiveVerdict({
      metricId: "CRYPTO_FUNDING",
      lang: "en",
      value: 0.028,
      unit: "%",
      asOf: "2026-12-02",
      nowUtc: "2026-12-03T10:00:00Z",
      freq: "D",
      delta: null,
      deltaWindowLabel: "1d"
    })
    assert.equal(fundingCrowded.severity, "watch")
    assert.ok(fundingCrowded.headline.includes("%/8h"))

    const cmeVoi = generateLiveVerdict({
      metricId: "CME_VOI",
      lang: "en",
      value: -2.1,
      unit: "%",
      asOf: "2026-12-02",
      nowUtc: "2026-12-03T10:00:00Z",
      freq: "D",
      delta: null,
      deltaWindowLabel: "1d",
      state: "SHORT_COVERING"
    })
    assert.equal(cmeVoi.headline.includes("SHORT_COVERING"), false)
    assert.equal(cmeVoi.watchNextEn.includes("NEW_LONGS"), false)

    const assetAligned20 = generateLiveVerdict({
      metricId: "ASSET_IMPACT",
      lang: "en",
      value: 22,
      unit: "score",
      asOf: "2026-12-02",
      nowUtc: "2026-12-03T10:00:00Z",
      freq: "D",
      delta: 1,
      deltaWindowLabel: "5d",
      state: "TAILWIND",
      extra: { symbol: "XAUUSD", fastScore: 22 }
    })
    assert.ok(assetAligned20.headline.includes("aligned with 1–5D fast bias"))

    const defHeadwind = generateLiveVerdict({
      metricId: "ASSET_IMPACT",
      lang: "en",
      value: -30,
      unit: "score",
      asOf: "2026-12-02",
      nowUtc: "2026-12-03T10:00:00Z",
      freq: "D",
      delta: -2,
      deltaWindowLabel: "5d",
      state: "HEADWIND",
      extra: { symbol: "XAUUSD", defensiveOverlayActive: true }
    })
    assert.equal(defHeadwind.severity, "watch")

    const cvol = generateLiveVerdict({
      metricId: "CVOL_SKEW",
      lang: "en",
      value: 2.0,
      unit: "index",
      asOf: "2026-12-02",
      nowUtc: "2026-12-03T10:00:00Z",
      freq: "D",
      delta: 0.2,
      deltaWindowLabel: "5d"
    })
    assert.equal(cvol.headline.includes("CALL_SKEW"), false)
    assert.equal(cvol.watchNextEn.includes("PUT_SKEW"), false)
  })

  it("formats fraction-unit CDS and spread series as basis points without leaking raw fraction unit text", () => {
    const rawUnit = "fraction (0.0044 = 44 bps; ×10^4 → bps in the view/unit-registry)"
    const cdsId = generateLiveVerdict({
      metricId: "EODHD:CDS_US",
      label: "US Sovereign 10Y CDS",
      block: "F",
      lang: "id",
      value: 0.0044,
      unit: rawUnit,
      asOf: "2026-12-02",
      nowUtc: "2026-12-03T10:00:00Z",
      freq: "D",
      delta: 0.0005,
      deltaWindowLabel: "20h",
      percentile: 72
    })
    assert.equal(cdsId.tier, "B")
    assert.ok(cdsId.headline.includes("44,0 bps"))
    assert.ok(cdsId.headline.includes("+5,0 bp"))
    assert.equal(cdsId.headline.toLowerCase().includes("fraction"), false)

    const cdsEn = generateLiveVerdict({
      metricId: "EODHD:CDS_US",
      label: "US Sovereign 10Y CDS",
      block: "F",
      lang: "en",
      value: 0.0044,
      unit: rawUnit,
      asOf: "2026-12-02",
      nowUtc: "2026-12-03T10:00:00Z",
      freq: "D",
      delta: 0.0005,
      deltaWindowLabel: "20d",
      percentile: 72
    })
    assert.equal(cdsEn.tier, "B")
    assert.ok(cdsEn.headline.includes("44.0 bps"))
    assert.ok(cdsEn.headline.includes("+5.0 bp"))
    assert.equal(cdsEn.headline.toLowerCase().includes("fraction"), false)

    assert.equal(
      inferMetricPolarity({
        metricId: "EODHD:CDS_US",
        lang: "en",
        value: 0.0044,
        unit: rawUnit,
        asOf: "2026-12-02",
        freq: "D",
        delta: null,
        deltaWindowLabel: "20d"
      }),
      "higher_tighter"
    )

    const spreadEn = generateLiveVerdict({
      metricId: "CUSTOM:CREDIT_SPREAD",
      label: "Credit Spread",
      lang: "en",
      value: 0.0125,
      unit: "fraction",
      asOf: "2026-12-02",
      nowUtc: "2026-12-03T10:00:00Z",
      freq: "D",
      delta: null,
      deltaWindowLabel: "20d"
    })
    assert.ok(spreadEn.headline.includes("125.0 bps"))
    assert.equal(spreadEn.headline.toLowerCase().includes("fraction"), false)
  })
})
