import { ArrowSquareOut, Compass, GlobeHemisphereWest, ShieldCheck } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { formatMofYenBillions } from "@/lib/i096Format"
import { formatVenueName, humanizeDeskToken, joinDeskSub } from "./deskFormat"
import {
  asArr,
  asRec,
  extractRowTs,
  findFinraShortPosition,
  findSeriesExactHit,
  findSeriesHit,
  fmt,
  fmtCompactShares,
  fmtS,
  fmtSignedUsdB,
  num,
  pickLatestTs,
  str,
  type Rec
} from "./deskI098Helpers"
import { DeskShell, type DeskI098PanelProps } from "./DeskI098Shell"

export function DeskI098GlobalFxPanel({ isId, deepBundles, asOfUtc }: DeskI098PanelProps) {
  const { openSeriesProvenance, openGlossary } = useTerminal()
  const root = asRec(deepBundles?.i098_cross_asset)
  const ticRows = asArr(asRec(root?.ticEquityCorp)?.rows)
  const globGroups = asRec(asRec(root?.globalOfficialI098)?.groups)
  const fxUsdRows = asArr(globGroups?.fx_usd)
  const onsRows = asArr(globGroups?.ons)
  const boeBisRows = asArr(globGroups?.boe_bis)
  const mofRows = asArr(globGroups?.mof_fx)
  const pmThemes = asRec(asRec(root?.predictionMarkets)?.themes)
  const pmContracts: Rec[] = []
  if (pmThemes) {
    for (const [theme, block] of Object.entries(pmThemes)) {
      const rec = asRec(block)
      const top = asArr(rec?.contracts)[0]
      if (top) pmContracts.push({ ...top, theme, impliedMean: rec?.impliedMean ?? null })
    }
  }
  const ticEqHit = findSeriesHit(ticRows, "TIC:EQUITY_NET_TOTAL")
  const ticCorpHit = findSeriesHit(ticRows, "TIC:CORP_NET_TOTAL")
  const swptHit = findSeriesHit(fxUsdRows, "FRED:SWPT")
  const swpt = swptHit?.value ?? null
  const ukSvcHit = findSeriesHit(onsRows, "ONS:UK_CPI_SERVICES_YOY")
  const ukSvc = ukSvcHit?.value ?? null
  const ukWagesHit = findSeriesHit(onsRows, "ONS:UK_AWE_REGULAR_YOY")
  const ukBeiHit = findSeriesHit(boeBisRows, "GLOBAL:UK_BEI_10Y")
  const mofIntHit = findSeriesHit(mofRows, "MOF_BOJ:FX_INTERVENTION_JPY_100M")
  const ukReerHit = findSeriesHit(boeBisRows, "GLOBAL:BIS_REER_GB")
  const swptSub =
    swpt === null
      ? isId
        ? "Likuiditas Dolar CB"
        : "Fed CB Liquidity Swaps"
      : swpt >= 5000
        ? isId
          ? "Stres Penarikan Swap CB"
          : "CB Swap Stress Draw"
        : swpt >= 1000
          ? isId
            ? "Waspada Penarikan Swap CB"
            : "Elevated CB Swap Draw"
          : swpt === 0
            ? isId
              ? "Tenang (Nol Penarikan)"
              : "Calm (Zero Draw)"
            : isId
              ? "Penggunaan Minimal"
              : "Minimal Usage"

  return (
    <DeskShell
      icon={<GlobeHemisphereWest size={16} className="text-[var(--accent-phi)]" />}
      title={
        isId
          ? "FX Global & Arus Kedaulatan · TIC Ekuitas/Korporasi, Swap CB, UK ONS/BoE, Intervensi MoF & Pasar Prediksi"
          : "Global FX & Sovereign Flows · TIC Equity/Corp, CB Swaps, UK ONS/BoE, MoF FX Intervention & Prediction Markets"
      }
      desc={
        isId
          ? "Arus masuk modal asing TIC, likuiditas swap Fed CB (SWPT), inflasi jasa/upah UK ONS, UK 10Y breakeven/M4/KPR BoE, BIS REER UK, intervensi JPY MoF, dan peluang Kalshi/Polymarket."
          : "TIC foreign equity/corp inflows, Fed CB liquidity swaps (SWPT), UK ONS services CPI/wages/PSNB, BoE UK 10Y breakeven/mortgages/M4, BIS UK REER, Japan MoF intervention & Kalshi/Polymarket odds."
      }
      asOf={str(root?.asOf) ?? asOfUtc?.slice(0, 10) ?? "—"}
      isId={isId}
      hasData={Boolean(root)}
      tiles={[
        {
          label: "TIC Equity · Corp",
          value: fmtSignedUsdB(ticEqHit?.value ?? null, 1),
          sub: `Corp ${fmtSignedUsdB(ticCorpHit?.value ?? null, 1)}`,
          asOf: pickLatestTs(ticEqHit?.ts, ticCorpHit?.ts),
          tone: "neutral",
          onClick: () => openSeriesProvenance("TIC:EQUITY_NET_TOTAL")
        },
        {
          label: "Fed CB Swaps (SWPT)",
          value: swpt !== null ? `${swpt < 0 ? "-" : ""}$${(Math.abs(swpt) / 1000).toFixed(2)}B` : "—",
          sub: swptSub,
          asOf: swptHit?.ts ?? null,
          tone: swpt === null ? "neutral" : swpt >= 5000 ? "loss" : swpt >= 1000 ? "warn" : "neutral",
          onClick: () => openSeriesProvenance("FRED:SWPT")
        },
        {
          label: "UK ONS Svc CPI · AWE",
          value: fmt(ukSvc, 1, "%"),
          sub: `Wages ${fmt(ukWagesHit?.value ?? null, 1, "%")} YoY`,
          asOf: pickLatestTs(ukSvcHit?.ts, ukWagesHit?.ts),
          tone: ukSvc !== null && ukSvc >= 4.5 ? "loss" : "neutral",
          onClick: () => openSeriesProvenance("ONS:UK_CPI_SERVICES_YOY")
        },
        {
          label: "BoE UK 10Y BEI",
          value: fmt(ukBeiHit?.value ?? null, 2, "%"),
          sub: "BoE IADB · Mortgages & M4",
          asOf: ukBeiHit?.ts ?? null,
          tone: "neutral",
          onClick: () => openSeriesProvenance("GLOBAL:UK_BEI_10Y")
        },
        {
          label: "MoF FX Intervention",
          value: formatMofYenBillions(mofIntHit?.value ?? null),
          sub: "Japan MoF History",
          asOf: mofIntHit?.ts ?? null,
          tone: "neutral",
          onClick: () => openSeriesProvenance("MOF_BOJ:FX_INTERVENTION_JPY_100M")
        },
        {
          label: "BIS UK REER",
          value: fmt(ukReerHit?.value ?? null, 1),
          sub: "Real Broad EER (GB)",
          asOf: ukReerHit?.ts ?? null,
          tone: "neutral",
          onClick: () => openSeriesProvenance("GLOBAL:BIS_REER_GB")
        }
      ]}
      extra={
        pmContracts.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 rounded-[6px] border border-border/70 bg-secondary/20 px-3 py-2">
            <button
              type="button"
              onClick={() => openGlossary("prediction_market_skew")}
              className="font-mono-num inline-flex min-h-[36px] cursor-pointer items-center gap-1 text-[10px] font-semibold text-[var(--accent-phi)] uppercase sm:min-h-0"
            >
              <Compass size={12} />
              <span>Kalshi / Polymarket</span>
              <ArrowSquareOut size={10} />
            </button>
            {pmContracts.slice(0, 6).map((p, idx) => {
              const prob = num(p.probYes)
              const pct = prob !== null ? (prob <= 1 ? prob * 100 : prob) : null
              const impMean = num(p.impliedMean)
              const rawTitle = str(p.title) ?? humanizeDeskToken(str(p.theme ?? p.ticker), "Event")
              const shortTitle = rawTitle.length > 34 ? `${rawTitle.slice(0, 33).trimEnd()}…` : rawTitle
              const stat = joinDeskSub(
                impMean !== null ? `μ ${impMean.toFixed(2)}` : null,
                pct !== null ? `${pct.toFixed(0)}%` : null
              )
              return (
                <span
                  key={`${str(p.ticker) ?? idx}`}
                  title={rawTitle}
                  className="font-mono-num rounded border border-border bg-card px-2 py-0.5 text-[10px] text-foreground"
                >
                  {formatVenueName(str(p.venue), "PM")} · {shortTitle}: <strong>{stat}</strong>
                </span>
              )
            })}
          </div>
        ) : null
      }
    />
  )
}

export function DeskI098PlumbingPanel({ isId, deepBundles, asOfUtc }: DeskI098PanelProps) {
  const { openSeriesProvenance, openGlossary } = useTerminal()
  const root = asRec(deepBundles?.i098_cross_asset)
  const cboeRows = asArr(asRec(root?.cboePutCall)?.rows)
  const eqBlock = asRec(root?.equityAlt)
  const eqMetrics = asArr(eqBlock?.metrics)
  const realEconRows = asArr(eqBlock?.realEconomySeries)
  const diy = asRec(root?.diySignals)
  const spDix = asRec(asRec(diy?.constituentDix)?.SP500)
  const spyBo = asRec(asRec(diy?.buybackBlackout)?.SPY)
  const pcEqHit = findSeriesHit(cboeRows, "CBOE:PC_EQUITY")
  const pcIdxHit = findSeriesHit(cboeRows, "CBOE:PC_INDEX")
  const pcVixHit = findSeriesHit(cboeRows, "CBOE:PC_VIX")
  const vxdHit = findSeriesHit(cboeRows, "CBOE:VXD")
  const dspxHit = findSeriesHit(cboeRows, "CBOE:DSPX")
  const marginHit =
    findSeriesExactHit(eqMetrics, "FINRA_MARGIN_DEBIT_M") ??
    findSeriesHit(eqMetrics, "MARGIN_DEBT") ??
    findSeriesHit(eqMetrics, "DEBIT_BALANCES")
  const marginDebt = marginHit?.value ?? null
  const shortInt = findFinraShortPosition(eqMetrics)
  const capeHit = findSeriesExactHit(eqMetrics, "SHILLER_CAPE") ?? findSeriesHit(eqMetrics, "CAPE")
  const ecyHit = findSeriesExactHit(eqMetrics, "SHILLER_ECY") ?? findSeriesHit(eqMetrics, "ECY")
  const ecy = ecyHit?.value ?? null
  const tsmcHit = findSeriesExactHit(eqMetrics, "TSMC_MONTHLY_REV_YOY_PCT", "TSMC_REV_YOY")
  const tsmcYoy = tsmcHit && Math.abs(tsmcHit.value) <= 300 ? tsmcHit.value : null
  const dixBoTs = pickLatestTs(
    extractRowTs(spDix),
    extractRowTs(spyBo),
    extractRowTs(asRec(diy?.constituentDix)),
    extractRowTs(asRec(diy?.buybackBlackout))
  )

  return (
    <DeskShell
      icon={<ShieldCheck size={16} className="text-[var(--accent-phi)]" />}
      title={
        isId
          ? "Struktur Ekuitas & Opsi · CBOE P/C & DSPX, FINRA Margin/SI, Shiller ECY, TSMC, DIY DIX & Blackout"
          : "Equity & Options Structure · CBOE P/C & DSPX, FINRA Margin/SI, Shiller ECY, TSMC, DIY DIX & Blackout"
      }
      desc={
        isId
          ? "Rasio Put/Call harian CBOE (Ekuitas vs Indeks/SPX/DJX/VIX), VXD & DSPX, Margin Debt FINRA (1997–2026), Shiller CAPE/ECY, TSMC bulanan, serta DIX & Buyback Blackout."
          : "CBOE daily options P/C (Equity vs Index/SPX/DJX/VIX), VXD & DSPX, FINRA Margin Debt (1997–2026), Short Interest, Yale Shiller CAPE/ECY, TSMC revenue, DIY Constituent DIX & Buyback Blackout."
      }
      asOf={str(root?.asOf) ?? asOfUtc?.slice(0, 10) ?? "—"}
      isId={isId}
      hasData={Boolean(root)}
      tiles={[
        {
          label: "CBOE P/C Eq · Idx",
          value: `${fmt(pcEqHit?.value ?? null, 2)} / ${fmt(pcIdxHit?.value ?? null, 2)}`,
          sub: `VIX P/C ${fmt(pcVixHit?.value ?? null, 2)} · SPX/DJX`,
          asOf: pickLatestTs(pcEqHit?.ts, pcIdxHit?.ts, pcVixHit?.ts),
          tone: "neutral",
          onClick: () => openSeriesProvenance("CBOE:PC_EQUITY")
        },
        {
          label: "CBOE VXD · DSPX",
          value: `${fmt(vxdHit?.value ?? null, 1)} / ${fmt(dspxHit?.value ?? null, 1)}`,
          sub: isId ? "Vol Dow & Dispersi SPX" : "Dow Vol & SPX Dispersion",
          asOf: pickLatestTs(vxdHit?.ts, dspxHit?.ts),
          tone: "neutral",
          onClick: () => openSeriesProvenance("CBOE:DSPX")
        },
        {
          label: "FINRA Margin · SI",
          value:
            marginDebt !== null
              ? `${marginDebt < 0 ? "-" : ""}$${Math.round(Math.abs(marginDebt) / 1000).toLocaleString("en-US")}B`
              : "—",
          sub: shortInt
            ? `${shortInt.symbol ? `${shortInt.symbol} ` : ""}SI ${fmtCompactShares(shortInt.value)}`
            : "1997–2026 Margin Debt",
          asOf: pickLatestTs(marginHit?.ts, shortInt?.ts),
          tone: "neutral",
          onClick: () => openSeriesProvenance("EQUITY_ALT:FINRA_MARGIN_DEBIT_M")
        },
        {
          label: "Shiller CAPE · ECY",
          value: `${fmt(capeHit?.value ?? null, 1)}x · ${fmt(ecy, 2, "%")}`,
          sub: "Yale Excess CAPE Yield",
          asOf: pickLatestTs(capeHit?.ts, ecyHit?.ts),
          tone: ecy === null ? "neutral" : ecy <= 1.5 ? "warn" : "profit",
          onClick: () => openGlossary("shiller_ecy")
        },
        {
          label: "TSMC Monthly Rev",
          value: fmtS(tsmcYoy, 1, "% YoY"),
          sub: isId ? "Indikator Siklus AI/Semi" : "AI / Semi Cycle Gauge",
          asOf: tsmcHit?.ts ?? null,
          tone: tsmcYoy !== null && tsmcYoy >= 20 ? "profit" : "neutral",
          onClick: () => openSeriesProvenance("EQUITY_ALT:TSMC_MONTHLY_REV_YOY_PCT")
        },
        {
          label: "DIY DIX · Blackout",
          value: `${fmt(num(spDix?.dix_pct), 1, "%")} · ${fmt(num(spyBo?.blackout_pct), 0, "%")}`,
          sub: joinDeskSub(`DIX Z60 ${fmtS(num(spDix?.z_60d), 2, "σ")}`, humanizeDeskToken(str(spyBo?.state), "10b-18")),
          asOf: dixBoTs,
          tone: num(spyBo?.blackout_pct) !== null && (num(spyBo?.blackout_pct) as number) >= 50 ? "warn" : "neutral",
          onClick: () => openGlossary("constituent_dix")
        }
      ]}
      extra={
        realEconRows.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5 rounded-[6px] border border-border/70 bg-secondary/20 px-3 py-2">
            <span className="font-mono-num text-[10px] font-semibold text-[var(--accent-phi)] uppercase">
              {isId ? "Ekonomi Riil & Kargo" : "Real Economy & Freight"}
            </span>
            {realEconRows.slice(0, 6).map((r, idx) => {
              const sid = str(r.seriesId)
              const val = num(r.value)
              const unit = str(r.unit) ?? ""
              const ts = extractRowTs(r)
              const label = (str(r.label) ?? sid ?? "Series").replace(/^US\s+/i, "")
              return (
                <button
                  key={sid ?? idx}
                  type="button"
                  onClick={() => {
                    if (sid) openSeriesProvenance(sid)
                  }}
                  className="font-mono-num cursor-pointer rounded border border-border bg-card px-2 py-0.5 text-[10px] text-foreground hover:border-[var(--accent-phi)]"
                >
                  {label}:{" "}
                  <strong>
                    {val !== null ? `${val.toLocaleString("en-US", { maximumFractionDigits: 2 })}${unit ? ` ${unit}` : ""}` : "—"}
                  </strong>
                  {ts ? <span className="ml-1 text-[9px] text-[var(--ink-muted)]">({ts.slice(0, 7)})</span> : null}
                </button>
              )
            })}
          </div>
        ) : null
      }
    />
  )
}
