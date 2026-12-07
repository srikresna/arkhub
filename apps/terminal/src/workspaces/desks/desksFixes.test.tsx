import { describe, expect, test } from "bun:test"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToStaticMarkup } from "react-dom/server"
import { TerminalProvider } from "@/context/TerminalContext"
import { DeskHeaderBar } from "./DeskHeaderBar"
import { resolveGoldBasisMomTone } from "./DeskCommoditiesPage"
import { formatNetflowMillions } from "./DeskCryptoInstPage"
import { formatBtpBundSpread, GLOBAL_FX_CHART_SERIES } from "./DeskGlobalFxPage"
import {
  buildCbFilterCodes,
  FxG8CbNewsToneWire,
  resolveBankCurrency
} from "./fx/FxG8CbNewsToneWire"
import { evaluateCarryCrashGate, heatmapCorrelationStyle } from "./fx/fxG8Helpers"
import {
  computeSnbYAxisDomain,
  scaleSnbHistoryToBillions
} from "./fx/FxG8InterventionTotPanel"
import { resolveBasisTradeKpiState } from "./DeskPlumbingPage"
import { findEthBurnMetric } from "./DeskI098CrossAssetPanels"

describe("Institutional Desks Wave A/B/C/D/E regressions", () => {
  test("DeskHeaderBar renders h2 without duplicate h1", () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <TerminalProvider>
          <DeskHeaderBar deskPage="desk_plumbing" asOfUtc="2026-12-06T12:00:00Z" />
        </TerminalProvider>
      </QueryClientProvider>
    )
    expect(html).toContain("<h2")
    expect(html).not.toContain("<h1")
  })

  test("FxG8CbNewsToneWire maps BIS to null currency, renders BIS monogram without US flag, and uses Rilis Resmi heading in ID", () => {
    expect(resolveBankCurrency("FED")).toBe("USD")
    expect(resolveBankCurrency("BIS")).toBeNull()

    const items = [
      {
        bank_code: "BIS",
        title: "BIS Quarterly Review on global dollar funding",
        url: "https://www.bis.org/example",
        published_at_utc: "2026-12-06T12:00:00Z",
        source: "bis_rss",
        tone_score: -0.25,
        stance: "NEUTRAL",
        verbal_intervention_flag: false
      },
      {
        bank_code: "ECB",
        title: "ECB Governing Council statement",
        url: "https://www.ecb.europa.eu/example",
        published_at_utc: "2026-12-06T10:00:00Z",
        source: "ecb_rss",
        tone_score: 0.4,
        stance: "HAWKISH",
        verbal_intervention_flag: false
      }
    ]
    expect(buildCbFilterCodes(items)).toContain("BIS")
    expect(buildCbFilterCodes([items[1]])).not.toContain("BIS")

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <TerminalProvider>
          <FxG8CbNewsToneWire
            isId
            wire={{
              by_bank: {},
              item_count: 2,
              recent_items: items
            }}
          />
        </TerminalProvider>
      </QueryClientProvider>
    )
    expect(html).toContain("Rilis Resmi &amp; Nada 8 Bank Sentral G8")
    expect(html).not.toContain("Kawat")
    expect(html).toContain(">BIS<")
    const bisRowIdx = html.indexOf("BIS Quarterly Review on global dollar funding")
    expect(bisRowIdx).toBeGreaterThan(-1)
    const beforeBisTitle = html.slice(Math.max(0, bisRowIdx - 900), bisRowIdx)
    expect(beforeBisTitle).not.toContain('aria-label="USD flag"')
  })

  test("DeskPlumbingPage resolves basis-trade states and keeps null neutral", () => {
    expect(resolveBasisTradeKpiState(true, -1.7)).toEqual({
      value: "SQUEEZE",
      tone: "loss"
    })
    expect(resolveBasisTradeKpiState(false, -1.65)).toEqual({
      value: "CROWDED (REPO CALM)",
      tone: "warn"
    })
    expect(resolveBasisTradeKpiState(false, -1.5)).toEqual({
      value: "CROWDED (REPO CALM)",
      tone: "warn"
    })
    expect(resolveBasisTradeKpiState(false, -1.2)).toEqual({
      value: "NORMAL",
      tone: "profit"
    })
    expect(resolveBasisTradeKpiState(false, null)).toEqual({
      value: "—",
      tone: "neutral"
    })
  })

  test("DeskGlobalFxPage removes dead XCCY:NZDUSD_3M and formats BTP-Bund sign dynamically", () => {
    expect(GLOBAL_FX_CHART_SERIES.some((s) => s.id === "XCCY:NZDUSD_3M")).toBe(false)
    expect(GLOBAL_FX_CHART_SERIES.filter((s) => s.id.startsWith("XCCY:")).length).toBe(6)
    expect(formatBtpBundSpread(112)).toBe("BTP−Bund +112bp")
    expect(formatBtpBundSpread(-12)).toBe("BTP−Bund -12bp")
    expect(formatBtpBundSpread(0)).toBe("BTP−Bund 0bp")
  })

  test("FxG8 carry-crash veto returns DATA_PENDING on all-null inputs and scales SNB history to CHF B", () => {
    expect(evaluateCarryCrashGate({ fsiTotal: null, vix: null, move: null })).toEqual({
      status: "DATA_PENDING",
      observedCount: 0,
      reasons: []
    })
    expect(evaluateCarryCrashGate({ fsiTotal: 0.4, vix: null, move: null }).status).toBe("PARTIAL")
    expect(evaluateCarryCrashGate({ fsiTotal: 0.4, vix: 18, move: 95 }).status).toBe("CLEAR")
    expect(evaluateCarryCrashGate({ fsiTotal: 2.3, vix: 18, move: 95 }).status).toBe("VETO_ACTIVE")

    const scaled = scaleSnbHistoryToBillions([
      { ts: "2026-11-28", value: 468000 },
      { ts: "2026-12-05", value: 472500 }
    ])
    expect(scaled).toEqual([
      { ts: "11-28", value: 468 },
      { ts: "12-05", value: 472.5 }
    ])
    const [minY, maxY] = computeSnbYAxisDomain(scaled)
    expect(minY).toBeLessThan(468)
    expect(maxY).toBeGreaterThan(472.5)
  })

  test("Crypto netflow avoids -$0M, Gold BM20 colors by basis_mom_20d, and correlation palette is non-PnL", () => {
    expect(formatNetflowMillions(0)).toBe("Netflow $0M")
    expect(formatNetflowMillions(-0.2)).toBe("Netflow $0M")
    expect(formatNetflowMillions(-42.6)).toBe("Netflow -$43M")
    expect(formatNetflowMillions(15.2)).toBe("Netflow +$15M")

    expect(resolveGoldBasisMomTone(-2.5)).toBe("loss")
    expect(resolveGoldBasisMomTone(1.2)).toBe("profit")
    expect(resolveGoldBasisMomTone(0)).toBe("neutral")
    expect(resolveGoldBasisMomTone(null)).toBe("neutral")

    const posCorr = heatmapCorrelationStyle(0.8, "dark")
    const negCorr = heatmapCorrelationStyle(-0.8, "dark")
    expect(posCorr.color).not.toContain("semantic-profit")
    expect(negCorr.color).not.toContain("semantic-loss")
  })

  test("DeskI098CrossAssetPanels prefers live _D7_PCT burn rate over alphabetically earlier _D30_PCT", () => {
    const rows = [
      { seriesId: "ETH_NET_ISSUANCE_ANN_D30_PCT", value: 0.84, source: "ultrasound" },
      { seriesId: "ETH_NET_ISSUANCE_ANN_D7_PCT", value: 0.71, source: "ultrasound" }
    ]
    expect(findEthBurnMetric(rows)).toEqual({ value: 0.71, kind: "pct" })
  })
})
