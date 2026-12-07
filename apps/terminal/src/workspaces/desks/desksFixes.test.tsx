import { describe, expect, test } from "bun:test"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToStaticMarkup } from "react-dom/server"
import { TerminalProvider } from "@/context/TerminalContext"
import {
  buildCbFilterCodes,
  FxG8CbNewsToneWire,
  resolveBankCurrency
} from "./fx/FxG8CbNewsToneWire"
import { resolveBasisTradeKpiState } from "./DeskPlumbingPage"
import { findEthBurnMetric } from "./DeskI098CrossAssetPanels"

describe("Task 3: V-20 & WARN desks fixes (FxG8 BIS, DeskPlumbing KPI, ETH Burn D7)", () => {
  test("FxG8CbNewsToneWire maps BIS to null currency, renders BIS monogram without US flag, and adds BIS filter pill", () => {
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
            isId={false}
            wire={{
              by_bank: {},
              item_count: 2,
              recent_items: items
            }}
          />
        </TerminalProvider>
      </QueryClientProvider>
    )
    expect(html).toContain(">BIS<")
    const bisRowIdx = html.indexOf("BIS Quarterly Review on global dollar funding")
    expect(bisRowIdx).toBeGreaterThan(-1)
    const beforeBisTitle = html.slice(Math.max(0, bisRowIdx - 900), bisRowIdx)
    expect(beforeBisTitle).not.toContain('aria-label="USD flag"')
  })

  test("DeskPlumbingPage resolves intermediate amber CROWDED (REPO CALM) state when !squeeze and minUstZ <= -1.5", () => {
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
      value: "NORMAL",
      tone: "profit"
    })
  })

  test("DeskI098CrossAssetPanels prefers live _D7_PCT burn rate over alphabetically earlier _D30_PCT", () => {
    const rows = [
      { seriesId: "ETH_NET_ISSUANCE_ANN_D30_PCT", value: 0.84, source: "ultrasound" },
      { seriesId: "ETH_NET_ISSUANCE_ANN_D7_PCT", value: 0.71, source: "ultrasound" }
    ]
    expect(findEthBurnMetric(rows)).toEqual({ value: 0.71, kind: "pct" })
  })
})
