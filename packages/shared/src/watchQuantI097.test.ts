import { describe, expect, test } from "bun:test"
import type { SeriesMap, SeriesPoint } from "./watchCalcEngine"
import { WATCH_DOMAIN_NAMES, WATCH_INSTITUTIONAL_TRIGGER_KEYS } from "./watch"
import { WATCH_GLOSSARY_I095 } from "./watchGlossaryI095"
import {
  computeCrossAssetQuant,
  computePortfolioStress,
  QUANT_EVENT_STUDY_V2_BUCKET_LABELS,
  QUANT_EVENT_STUDY_V2_TYPES,
  QUANT_INST_STRESS_FACTORS,
  QUANT_MACRO_FACTORS
} from "./watchQuant"

function makeSeries(count: number, fn: (i: number) => number, startIso = "2024-01-01"): SeriesPoint[] {
  const startMs = Date.parse(`${startIso}T00:00:00Z`)
  const out: SeriesPoint[] = []
  for (let i = 0; i < count; i += 1) {
    const d = new Date(startMs + i * 86_400_000).toISOString().slice(0, 10)
    out.push([d, fn(i)] as const)
  }
  return out
}

describe("I-097 shared SSOT", () => {
  test("exposes all 21 watch domains and 7 institutional trigger keys", () => {
    expect(WATCH_DOMAIN_NAMES).toContain("crypto_options")
    expect(WATCH_DOMAIN_NAMES).toContain("stablecoins")
    expect(WATCH_DOMAIN_NAMES).toContain("crypto_onchain")
    expect(WATCH_DOMAIN_NAMES).toContain("comex_stocks")
    expect(WATCH_DOMAIN_NAMES).toContain("eia_energy")
    expect(WATCH_DOMAIN_NAMES).toContain("pd_positions")
    expect(WATCH_DOMAIN_NAMES).toContain("cme_analytics")
    expect(WATCH_DOMAIN_NAMES).toContain("fx_xccy")
    expect(WATCH_DOMAIN_NAMES).toContain("cds_corporate")
    expect(WATCH_DOMAIN_NAMES).toContain("sector_rotation")
    expect(WATCH_DOMAIN_NAMES).toContain("corporate_macro")
    expect(WATCH_INSTITUTIONAL_TRIGGER_KEYS.length).toBeGreaterThanOrEqual(7)
  })

  test("fixes P1-6 SPR wording and exposes 3 new bilingual glossary entries", () => {
    const comexEntry = WATCH_GLOSSARY_I095.comex_registered_eligible!
    expect(comexEntry.foundationEn).toContain("Strategic Petroleum Reserve (SPR, WCSSTUS1)")
    expect(comexEntry.foundationId).toContain("Cadangan Minyak Strategis (SPR, WCSSTUS1)")
    expect(comexEntry.foundationEn.toLowerCase()).not.toContain("crude production")
    expect(comexEntry.foundationId.toLowerCase()).not.toContain("produksi minyak mentah")

    expect(WATCH_GLOSSARY_I095.fx_xccy_cip_basis).toBeDefined()
    expect(WATCH_GLOSSARY_I095.stablecoin_onchain_mvrv).toBeDefined()
    expect(WATCH_GLOSSARY_I095.treasury_basis_trade_squeeze).toBeDefined()
  })

  test("computes institutional stress betas, 3 new shocks, and 2 new episodes while preserving QUANT_MACRO_FACTORS", () => {
    expect(QUANT_MACRO_FACTORS.length).toBe(8)
    expect(QUANT_INST_STRESS_FACTORS).toEqual([
      "OFR_FSI",
      "VVIX",
      "COR1M",
      "MOVE",
      "BAA_AAA",
      "BTC_DVOL"
    ])
    expect(QUANT_EVENT_STUDY_V2_TYPES).toContain("EIA_WEEKLY")
    expect(QUANT_EVENT_STUDY_V2_TYPES).toContain("UST_AUCTION_DEMAND")
    expect(QUANT_EVENT_STUDY_V2_BUCKET_LABELS.EIA_WEEKLY.lowEn).toBe("Heavy Draw")
    expect(QUANT_EVENT_STUDY_V2_BUCKET_LABELS.UST_AUCTION_DEMAND.highEn).toBe("Strong Indirect")

    const n = 220
    const ofrFsi = makeSeries(n, (i) => -0.5 + Math.sin(i * 0.08) * 1.4)
    const vvix = makeSeries(n, (i) => 92 + Math.cos(i * 0.09) * 14)
    const cor1m = makeSeries(n, (i) => 24 + Math.sin(i * 0.07) * 8)
    const move = makeSeries(n, (i) => 102 + Math.cos(i * 0.06) * 12)
    const dbaa = makeSeries(n, (i) => 6.1 + Math.sin(i * 0.05) * 0.3)
    const daaa = makeSeries(n, (i) => 5.1 + Math.cos(i * 0.05) * 0.15)
    const dvol = makeSeries(n, (i) => 56 + Math.sin(i * 0.1) * 10)
    const es1 = makeSeries(n, (i) => 5200 - ofrFsi[i]![1] * 90 - (move[i]![1] - 102) * 8 - (cor1m[i]![1] - 24) * 12)
    const xau = makeSeries(n, (i) => 2400 + ofrFsi[i]![1] * 25 + Math.sin(i * 0.11) * 30)
    const btc = makeSeries(n, (i) => 65000 - ofrFsi[i]![1] * 2200 + Math.cos(i * 0.08) * 1500)

    const seriesMap: SeriesMap = {
      "PRICE:ES1": es1,
      "PRICE:XAUUSD": xau,
      "PRICE:BTCUSD": btc,
      "OFR:FSI_TOTAL": ofrFsi,
      "CBOE:VVIX": vvix,
      "CBOE:COR1M": cor1m,
      "YAHOO:MOVE": move,
      "FRED:DBAA": dbaa,
      "FRED:DAAA": daaa,
      "DERIBIT:BTC_DVOL": dvol,
      "FRED:VIXCLS": makeSeries(n, (i) => 18 + Math.sin(i * 0.08) * 4)
    }

    const cross = computeCrossAssetQuant(seriesMap)
    expect(cross.macroBetas.factors.length).toBe(8)
    expect(cross.instStressBetas?.factors).toEqual([...QUANT_INST_STRESS_FACTORS])
    expect(cross.instStressBetas?.matrix.length).toBe(14)
    expect(cross.instStressBetas?.matrix[0]?.length).toBe(6)

    const stress = computePortfolioStress([{ symbol: "ES1", weight: 1 }], seriesMap)
    expect(stress.netInstStressBetas).toBeDefined()
    expect(stress.netInstStressBetas!.OFR_FSI).toBeLessThan(0)
    expect(stress.netInstStressBetas!.MOVE).toBeLessThan(0)
    expect(stress.netInstStressBetas!.COR1M).toBeLessThan(0)

    const shockById = Object.fromEntries(stress.parametricShocks.map((s) => [s.id, s]))
    expect(shockById.ofr_fsi_plus_2?.portfolioPnlPct).toBeLessThan(0)
    expect(shockById.move_to_140?.portfolioPnlPct).toBeLessThan(0)
    expect(shockById.cor1m_spike_70?.portfolioPnlPct).toBeLessThan(0)

    const epById = Object.fromEntries(stress.historicalEpisodes.map((e) => [e.id, e]))
    expect(epById["2019_repo_spike"]?.startDate).toBe("2019-09-12")
    expect(epById["2019_repo_spike"]?.endDate).toBe("2019-09-25")
    expect(epById["2025_tariff_basis_shock"]?.startDate).toBe("2025-04-02")
    expect(epById["2025_tariff_basis_shock"]?.endDate).toBe("2025-04-11")
  })
})
