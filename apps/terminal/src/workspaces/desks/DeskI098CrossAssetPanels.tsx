import type { ReactNode } from "react"
import { ArrowSquareOut, Compass, Cube, CurrencyBtc, GlobeHemisphereWest, ShieldCheck } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

type Rec = Record<string, unknown>

export interface DeskI098PanelProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
}

const asRec = (v: unknown): Rec | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : null)
const asArr = (v: unknown): readonly Rec[] => (Array.isArray(v) ? (v.filter((x) => x && typeof x === "object") as Rec[]) : [])
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null)
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null)
const fmt = (v: number | null, d = 2, s = ""): string => (v !== null ? `${v.toFixed(d)}${s}` : "—")
const fmtS = (v: number | null, d = 2, s = ""): string => (v !== null ? `${v > 0 ? "+" : ""}${v.toFixed(d)}${s}` : "—")

function findSeries(rows: readonly Rec[], idOrMatch: string): number | null {
  const target = idOrMatch.toUpperCase()
  for (const r of rows) {
    const sid = str(r.seriesId ?? r.series_id ?? r.metricKey ?? r.metric_key)?.toUpperCase()
    if (sid === target || (sid && sid.includes(target))) {
      const val = num(r.value)
      if (val !== null) return val
    }
  }
  return null
}

function fmtCompactUsd(v: number | null): string {
  if (v === null) return "—"
  const abs = Math.abs(v)
  const sign = v < 0 ? "-" : ""
  if (abs >= 1e12) return `${sign}$${(abs / 1e12).toFixed(2)}T`
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(1)}M`
  return `${sign}$${abs.toFixed(0)}`
}

interface TileItem {
  readonly label: string
  readonly value: string
  readonly sub: string
  readonly tone?: "neutral" | "profit" | "loss" | "warn"
  readonly onClick?: () => void
}

function DeskShell({
  icon,
  title,
  desc,
  asOf,
  isId,
  hasData,
  tiles,
  extra
}: {
  readonly icon: ReactNode
  readonly title: string
  readonly desc: string
  readonly asOf: string
  readonly isId: boolean
  readonly hasData: boolean
  readonly tiles: readonly TileItem[]
  readonly extra?: ReactNode
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            {icon}
            <span>{title}</span>
            <Badge variant="phi">I-098</Badge>
          </CardTitle>
          <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">asOf {asOf}</span>
        </div>
        <CardDescription>{desc}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {!hasData ? (
          <div className="rounded-[6px] border border-dashed border-border bg-secondary/15 px-3 py-3 text-xs text-[var(--ink-secondary)]">
            {isId
              ? "Bundle I-098 cross-asset menunggu sinkronisasi data terbaru."
              : "I-098 cross-asset bundle is awaiting the next publication refresh."}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {tiles.map((t) => {
                const color =
                  t.tone === "loss"
                    ? "var(--semantic-loss)"
                    : t.tone === "warn"
                      ? "var(--semantic-warn)"
                      : t.tone === "profit"
                        ? "var(--semantic-profit)"
                        : "var(--ink-primary)"
                return (
                  <button
                    key={t.label}
                    type="button"
                    onClick={t.onClick}
                    className="cursor-pointer rounded-[6px] border border-border bg-secondary/25 p-2.5 text-left transition-colors hover:border-[var(--accent-phi)]"
                  >
                    <div className="font-mono-num truncate text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                      {t.label}
                    </div>
                    <div className="font-mono-num mt-1 text-sm font-semibold" style={{ color }}>
                      {t.value}
                    </div>
                    <div className="font-mono-num mt-0.5 truncate text-[10px] text-[var(--ink-secondary)]">
                      {t.sub}
                    </div>
                  </button>
                )
              })}
            </div>
            {extra}
          </>
        )}
      </CardContent>
    </Card>
  )
}

export function DeskI098CryptoPanel({ isId, deepBundles, asOfUtc }: DeskI098PanelProps) {
  const { openSeriesProvenance, openGlossary } = useTerminal()
  const root = asRec(deepBundles?.i098_cross_asset)
  const hlRows = asArr(asRec(root?.hyperliquidFunding)?.rows)
  const cf = asRec(root?.cryptoFundamentals)
  const cfMetrics = asArr(cf?.metrics)
  const btcOn = asArr(cf?.onchainExtended).find((o) => str(o.asset)?.toUpperCase() === "BTC") ?? null
  const cmeBasis = asRec(asRec(root?.diySignals)?.cmeCryptoBasisVsSofr)
  const btcBasis = asRec(cmeBasis?.BTC)
  const ethBasis = asRec(cmeBasis?.ETH)
  const puell = num(btcOn?.puellMultiple)
  const exSupply = num(btcOn?.exchangeSupplyPct)
  const ethTvl = findSeries(cfMetrics, "ETH_TVL") ?? findSeries(cfMetrics, "DEFILLAMA_ETH_TVL")
  const lidoApr = findSeries(cfMetrics, "LIDO_STETH") ?? findSeries(cfMetrics, "STETH_AP")
  const ethBurn = findSeries(cfMetrics, "ULTRASOUND") ?? findSeries(cfMetrics, "ETH_BURN")
  const blobVal = findSeries(cfMetrics, "BLOBSCAN") ?? findSeries(cfMetrics, "BLOB")
  const mempoolFee = findSeries(cfMetrics, "MEMPOOL_FEE") ?? findSeries(cfMetrics, "MEMPOOL")
  const cryptoFng = findSeries(cfMetrics, "CRYPTO_FNG") ?? findSeries(cfMetrics, "FEAR_GREED")
  const btcB = num(btcBasis?.basis_vs_sofr_pct)
  const ethB = num(ethBasis?.basis_vs_sofr_pct)

  return (
    <DeskShell
      icon={<CurrencyBtc size={16} className="text-[var(--accent-phi)]" />}
      title={isId ? "I-098 Kripto Institusional · Hyperliquid, On-Chain Siklus & CME Basis vs SOFR" : "I-098 Crypto Institutional · Hyperliquid, On-Chain Cycles & CME Basis vs SOFR"}
      desc={isId ? "Funding multi-venue (BinPerp/BybitPerp/HlPerp), Puell Multiple & Hash Ribbons, DeFiLlama ETH/L2/Lido, Ultrasound/Blobscan/Mempool, F&G & CME Basis." : "Multi-venue funding (BinPerp/BybitPerp/HlPerp), Puell Multiple & Hash Ribbons, DeFiLlama ETH/L2/Lido, Ultrasound/Blobscan/Mempool, F&G & CME Basis."}
      asOf={str(root?.asOf) ?? asOfUtc?.slice(0, 10) ?? "—"}
      isId={isId}
      hasData={Boolean(root)}
      tiles={[
        {
          label: "Puell · HashRate",
          value: fmt(puell, 2, "x"),
          sub: num(btcOn?.hashRate) !== null ? `HR ${(num(btcOn?.hashRate) as number).toFixed(0)} TH/s` : "CoinMetrics",
          tone: puell !== null && puell <= 0.6 ? "profit" : puell !== null && puell >= 2.2 ? "loss" : "neutral",
          onClick: () => openGlossary("puell_hash_ribbons")
        },
        {
          label: isId ? "Suplai Bursa BTC%" : "BTC Exch Supply %",
          value: fmt(exSupply, 2, "%"),
          sub: "CoinMetrics Community",
          onClick: () => openSeriesProvenance("ONCHAIN:BTC_EX_SUPPLY_PCT")
        },
        {
          label: "DeFiLlama ETH · Lido",
          value: fmtCompactUsd(ethTvl),
          sub: `Lido stETH ${fmt(lidoApr, 2, "%")} APR`,
          onClick: () => openSeriesProvenance("CRYPTO_FUND:ETH_TVL_USD")
        },
        {
          label: "Burn · Blob · Mempool",
          value: ethBurn !== null ? fmtS(ethBurn, 2) : fmt(mempoolFee, 0, " sat/vB"),
          sub: `Blob ${fmt(blobVal, 0)} · Mem ${fmt(mempoolFee, 0, " s/vB")}`,
          onClick: () => openSeriesProvenance("CRYPTO_FUND:MEMPOOL_FASTEST_FEE")
        },
        {
          label: "Crypto Fear & Greed",
          value: cryptoFng !== null ? `${Math.round(cryptoFng)}/100` : "—",
          sub: "Alternative.me",
          tone: cryptoFng !== null && cryptoFng <= 25 ? "profit" : cryptoFng !== null && cryptoFng >= 75 ? "warn" : "neutral",
          onClick: () => openSeriesProvenance("CRYPTO_FUND:CRYPTO_FNG")
        },
        {
          label: "CME Basis vs SOFR",
          value: `BTC ${fmtS(btcB, 2, "%")}`,
          sub: `ETH ${fmtS(ethB, 2, "%")} · ${str(btcBasis?.state) ?? "CME"}`,
          tone: btcB !== null && btcB >= 8 ? "warn" : btcB !== null && btcB < 0 ? "loss" : "profit",
          onClick: () => openSeriesProvenance("DIY:CME_BTC_BASIS_VS_SOFR_PCT")
        }
      ]}
      extra={
        hlRows.length > 0 ? (
          <div className="overflow-x-auto rounded-[6px] border border-border/70">
            <table className="w-full text-left text-[11px] font-mono-num">
              <thead>
                <tr className="border-b border-border bg-secondary/30 text-[10px] text-[var(--ink-muted)] uppercase">
                  <th className="px-2.5 py-1.5">Coin</th>
                  <th className="px-2.5 py-1.5">Venue</th>
                  <th className="px-2.5 py-1.5 text-right">8h Funding</th>
                  <th className="px-2.5 py-1.5 text-right">Ann %</th>
                  <th className="px-2.5 py-1.5 text-right">OI USD</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {hlRows.slice(0, 8).map((r, idx) => (
                  <tr key={`${str(r.coin) ?? "C"}-${str(r.venue) ?? idx}`}>
                    <td className="px-2.5 py-1 font-semibold text-foreground">{str(r.coin) ?? "—"}</td>
                    <td className="px-2.5 py-1 text-[var(--ink-secondary)]">{str(r.venue) ?? "COMPOSITE"}</td>
                    <td className="px-2.5 py-1 text-right">{fmtS(num(r.funding8hBps), 2, " bp")}</td>
                    <td className="px-2.5 py-1 text-right">{fmtS(num(r.fundingAnnPct), 1, "%")}</td>
                    <td className="px-2.5 py-1 text-right text-[var(--ink-secondary)]">{fmtCompactUsd(num(r.oiUsd))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null
      }
    />
  )
}

export function DeskI098CommoditiesPanel({ isId, deepBundles, asOfUtc }: DeskI098PanelProps) {
  const { openSeriesProvenance, openGlossary } = useTerminal()
  const root = asRec(deepBundles?.i098_cross_asset)
  const eia = asRec(root?.eiaWpsrSteo)
  const wpsrRows = asArr(eia?.wpsr)
  const comm = asRec(root?.commoditiesAlt)
  const rigs = asArr(comm?.bakerHughesRigs)
  const deliveries = asArr(comm?.comexDeliveries)
  const leaseGsr = asRec(asRec(root?.diySignals)?.metalsImpliedLeaseAndGsr)
  const gsr = asRec(leaseGsr?.gsr)
  const gcLease = asRec(asRec(leaseGsr?.implied_lease)?.GC)
  const siLease = asRec(asRec(leaseGsr?.implied_lease)?.SI)
  const globGroups = asRec(asRec(root?.globalOfficialI098)?.groups)
  const boeBisRows = asArr(globGroups?.boe_bis)
  const cliRows = asArr(globGroups?.oecd_cli)
  const usProd = findSeries(wpsrRows, "WCRFPUS2")
  const refUtil = findSeries(wpsrRows, "WPULEUS3")
  const opecSpare = num(asRec(eia?.derivedBalances)?.opecSpareCapacityMmbd)
  const rigsUs = findSeries(rigs, "US_TOTAL") ?? num(rigs[0]?.value)
  const gcMtd = deliveries.find((r) => str(r.metal)?.toUpperCase().includes("GOLD")) ?? deliveries[0] ?? null

  return (
    <DeskShell
      icon={<Cube size={16} className="text-[var(--accent-phi)]" />}
      title={isId ? "I-098 Komoditas & Siklus Fisik · EIA WPSR/STEO, Baker Hughes, COMEX MTD, Lease/GSR & Impuls Kredit Tiongkok" : "I-098 Physical Commodities & Cycle · EIA WPSR/STEO, Baker Hughes, COMEX MTD, Lease/GSR & China Credit Impulse"}
      desc={isId ? "Neraca produksi/kilang/OPEC EIA, rig aktif mingguan Baker Hughes, pengiriman MTD COMEX, tingkat sewa logam tersirat, BIS WS_TC & OECD CLI." : "EIA production/refinery/OPEC balance, Baker Hughes NA weekly rigs, COMEX MTD delivery notices, implied metals lease & GSR, BIS WS_TC & OECD CLI."}
      asOf={str(root?.asOf) ?? asOfUtc?.slice(0, 10) ?? "—"}
      isId={isId}
      hasData={Boolean(root)}
      tiles={[
        {
          label: "EIA WPSR · STEO OPEC",
          value: usProd !== null ? `${(usProd / 1000).toFixed(2)} Mb/d` : fmt(refUtil, 1, "%"),
          sub: `Ref ${fmt(refUtil, 1, "%")} · OPEC Spare ${fmt(opecSpare, 2)}`,
          onClick: () => openSeriesProvenance("EIA:CRUDE_PROD_KBD")
        },
        {
          label: "Baker Hughes NA Rigs",
          value: rigsUs !== null ? `${Math.round(rigsUs)} rigs` : "—",
          sub: str(rigs[0]?.ts) ?? "Weekly NA Rig Count",
          onClick: () => openSeriesProvenance("COMMOD_ALT:BH_US_TOTAL_RIGS")
        },
        {
          label: "COMEX MTD Delivery",
          value: gcMtd ? `${Math.round(num(gcMtd.mtdCumulative) ?? 0)} lots` : "—",
          sub: gcMtd ? `${str(gcMtd.metal) ?? "GOLD"} · ${str(gcMtd.contract) ?? "MTD"}` : "Issues & Stops PDF",
          onClick: () => openSeriesProvenance("COMMOD_ALT:COMEX_GOLD_MTD")
        },
        {
          label: "DIY Metals Lease",
          value: `GC ${fmtS(num(gcLease?.implied_lease_pct), 2, "%")}`,
          sub: `SI ${fmtS(num(siLease?.implied_lease_pct), 2, "%")} · ${str(gcLease?.state) ?? "SOFR−Carry"}`,
          tone: num(gcLease?.implied_lease_pct) !== null && (num(gcLease?.implied_lease_pct) as number) >= 1 ? "warn" : "neutral",
          onClick: () => openSeriesProvenance("DIY:GC_IMPLIED_LEASE_PCT")
        },
        {
          label: "Gold–Silver Ratio",
          value: fmt(num(gsr?.gsr), 2, "x"),
          sub: `Z252 ${fmtS(num(gsr?.z_252d), 2, "σ")} · ${str(gsr?.state) ?? "GSR"}`,
          tone: num(gsr?.z_252d) !== null && (num(gsr?.z_252d) as number) >= 1.5 ? "profit" : "neutral",
          onClick: () => openSeriesProvenance("DIY:GSR")
        },
        {
          label: "BIS CN Credit · CLI",
          value: fmt(findSeries(boeBisRows, "GLOBAL:BIS_CN_PRIVATE_CREDIT_GDP"), 1, "% GDP"),
          sub: `CLI CHN ${fmt(findSeries(cliRows, "OECD:CLI_CHN"), 1)} · G20 ${fmt(findSeries(cliRows, "OECD:CLI_G20"), 1)}`,
          onClick: () => openGlossary("china_credit_impulse")
        }
      ]}
    />
  )
}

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
      const top = asArr(asRec(block)?.contracts)[0]
      if (top) pmContracts.push({ ...top, theme })
    }
  }
  const ticEq = findSeries(ticRows, "TIC:EQUITY_NET_TOTAL")
  const ticCorp = findSeries(ticRows, "TIC:CORP_NET_TOTAL")
  const swpt = findSeries(fxUsdRows, "FRED:SWPT")
  const ukSvc = findSeries(onsRows, "ONS:UK_CPI_SERVICES_YOY")
  const mofInt = findSeries(mofRows, "MOF_BOJ:FX_INTERVENTION_JPY_100M")

  return (
    <DeskShell
      icon={<GlobeHemisphereWest size={16} className="text-[var(--accent-phi)]" />}
      title={isId ? "I-098 FX Global & Arus Kedaulatan · TIC Ekuitas/Korporasi, Swap CB, UK ONS/BoE, Intervensi MoF & Pasar Prediksi" : "I-098 Global FX & Sovereign Flows · TIC Equity/Corp, CB Swaps, UK ONS/BoE, MoF FX Intervention & Prediction Markets"}
      desc={isId ? "Arus masuk modal asing TIC, likuiditas swap FRED:SWPT, inflasi jasa/upah UK ONS, UK_BEI_10Y/M4/KPR BoE, BIS REER UK, intervensi JPY MoF, dan peluang Kalshi/Polymarket." : "TIC foreign equity/corp inflows, FRED:SWPT CB swaps, UK ONS services CPI/wages/PSNB, BoE UK_BEI_10Y/mortgages/M4, BIS UK REER, Japan MoF intervention & Kalshi/Polymarket odds."}
      asOf={str(root?.asOf) ?? asOfUtc?.slice(0, 10) ?? "—"}
      isId={isId}
      hasData={Boolean(root)}
      tiles={[
        {
          label: "TIC Equity · Corp",
          value: ticEq !== null ? `${ticEq > 0 ? "+" : ""}$${(ticEq / 1000).toFixed(1)}B` : "—",
          sub: `Corp ${ticCorp !== null ? `${ticCorp > 0 ? "+" : ""}$${(ticCorp / 1000).toFixed(1)}B` : "—"}`,
          onClick: () => openSeriesProvenance("TIC:EQUITY_NET_TOTAL")
        },
        {
          label: "FRED:SWPT CB Swaps",
          value: swpt !== null ? `$${(swpt / 1000).toFixed(2)}B` : "—",
          sub: isId ? "Likuiditas Dolar CB" : "Fed CB Liquidity Swaps",
          tone: swpt !== null && swpt >= 5000 ? "loss" : "profit",
          onClick: () => openSeriesProvenance("FRED:SWPT")
        },
        {
          label: "UK ONS Svc CPI · AWE",
          value: fmt(ukSvc, 1, "%"),
          sub: `Wages ${fmt(findSeries(onsRows, "ONS:UK_AWE_REGULAR_YOY"), 1, "%")} YoY`,
          tone: ukSvc !== null && ukSvc >= 4.5 ? "loss" : "neutral",
          onClick: () => openSeriesProvenance("ONS:UK_CPI_SERVICES_YOY")
        },
        {
          label: "BoE UK_BEI_10Y",
          value: fmt(findSeries(boeBisRows, "GLOBAL:UK_BEI_10Y"), 2, "%"),
          sub: "BoE IADB · Mortgages & M4",
          onClick: () => openSeriesProvenance("GLOBAL:UK_BEI_10Y")
        },
        {
          label: "MoF FX Intervention",
          value: mofInt !== null ? `${mofInt > 0 ? "+" : ""}¥${(mofInt / 10).toFixed(0)}B` : "—",
          sub: "Japan MoF History",
          onClick: () => openSeriesProvenance("MOF_BOJ:FX_INTERVENTION_JPY_100M")
        },
        {
          label: "BIS UK REER",
          value: fmt(findSeries(boeBisRows, "GLOBAL:BIS_REER_GB"), 1),
          sub: "Real Broad EER (GB)",
          onClick: () => openSeriesProvenance("GLOBAL:BIS_REER_GB")
        }
      ]}
      extra={
        pmContracts.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 rounded-[6px] border border-border/70 bg-secondary/20 px-3 py-2">
            <button type="button" onClick={() => openGlossary("prediction_market_skew")} className="font-mono-num inline-flex cursor-pointer items-center gap-1 text-[10px] font-semibold text-[var(--accent-phi)] uppercase">
              <Compass size={12} />
              <span>Kalshi / Polymarket</span>
              <ArrowSquareOut size={10} />
            </button>
            {pmContracts.slice(0, 6).map((p, idx) => {
              const prob = num(p.probYes)
              const pct = prob !== null ? (prob <= 1 ? prob * 100 : prob) : null
              return (
                <span key={`${str(p.ticker) ?? idx}`} className="font-mono-num rounded border border-border bg-card px-2 py-0.5 text-[10px] text-foreground">
                  {str(p.venue) ?? "PM"} · {str(p.theme ?? p.title ?? p.ticker) ?? "Event"}:{" "}
                  <strong>{pct !== null ? `${pct.toFixed(0)}%` : "—"}</strong>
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
  const eqMetrics = asArr(asRec(root?.equityAlt)?.metrics)
  const diy = asRec(root?.diySignals)
  const spDix = asRec(asRec(diy?.constituentDix)?.SP500)
  const spyBo = asRec(asRec(diy?.buybackBlackout)?.SPY)
  const marginDebt = findSeries(eqMetrics, "MARGIN_DEBT") ?? findSeries(eqMetrics, "DEBIT_BALANCES")
  const shortInt = findSeries(eqMetrics, "FINRA_SHORT_POSITION")
  const cape = findSeries(eqMetrics, "SHILLER_CAPE") ?? findSeries(eqMetrics, "CAPE")
  const ecy = findSeries(eqMetrics, "SHILLER_ECY") ?? findSeries(eqMetrics, "ECY")
  const tsmcYoy = findSeries(eqMetrics, "TSMC_REV_YOY") ?? findSeries(eqMetrics, "TSMC")

  return (
    <DeskShell
      icon={<ShieldCheck size={16} className="text-[var(--accent-phi)]" />}
      title={isId ? "I-098 Struktur Ekuitas & Opsi · CBOE P/C & DSPX, FINRA Margin/SI, Shiller ECY, TSMC, DIY DIX & Blackout" : "I-098 Equity & Options Structure · CBOE P/C & DSPX, FINRA Margin/SI, Shiller ECY, TSMC, DIY DIX & Blackout"}
      desc={isId ? "Rasio Put/Call harian CBOE (Ekuitas vs Indeks/SPX/DJX/VIX), VXD & DSPX, Margin Debt FINRA (1997–2026), Shiller CAPE/ECY, TSMC bulanan, serta DIX & Buyback Blackout." : "CBOE daily options P/C (Equity vs Index/SPX/DJX/VIX), VXD & DSPX, FINRA Margin Debt (1997–2026), Short Interest, Yale Shiller CAPE/ECY, TSMC revenue, DIY Constituent DIX & Buyback Blackout."}
      asOf={str(root?.asOf) ?? asOfUtc?.slice(0, 10) ?? "—"}
      isId={isId}
      hasData={Boolean(root)}
      tiles={[
        {
          label: "CBOE P/C Eq · Idx",
          value: `${fmt(findSeries(cboeRows, "CBOE:PC_EQUITY"), 2)} / ${fmt(findSeries(cboeRows, "CBOE:PC_INDEX"), 2)}`,
          sub: `VIX P/C ${fmt(findSeries(cboeRows, "CBOE:PC_VIX"), 2)} · SPX/DJX`,
          onClick: () => openSeriesProvenance("CBOE:PC_EQUITY")
        },
        {
          label: "CBOE VXD · DSPX",
          value: `${fmt(findSeries(cboeRows, "CBOE:VXD"), 1)} / ${fmt(findSeries(cboeRows, "CBOE:DSPX"), 1)}`,
          sub: isId ? "Vol Dow & Dispersi SPX" : "Dow Vol & SPX Dispersion",
          onClick: () => openSeriesProvenance("CBOE:DSPX")
        },
        {
          label: "FINRA Margin · SI",
          value: marginDebt !== null ? `$${(marginDebt / 1000).toFixed(0)}B` : "—",
          sub: shortInt !== null ? `SI ${fmtCompactUsd(shortInt)}` : "1997–2026 Margin Debt",
          onClick: () => openSeriesProvenance("EQUITY_ALT:FINRA_MARGIN_DEBT")
        },
        {
          label: "Shiller CAPE · ECY",
          value: `${fmt(cape, 1)}x · ${fmt(ecy, 2, "%")}`,
          sub: "Yale Excess CAPE Yield",
          tone: ecy !== null && ecy <= 1.5 ? "warn" : "profit",
          onClick: () => openGlossary("shiller_ecy")
        },
        {
          label: "TSMC Monthly Rev",
          value: fmtS(tsmcYoy, 1, "% YoY"),
          sub: isId ? "Bellwether Siklus AI/Semi" : "AI / Semi Cycle Bellwether",
          tone: tsmcYoy !== null && tsmcYoy >= 20 ? "profit" : "neutral",
          onClick: () => openSeriesProvenance("EQUITY_ALT:TSMC_REV_YOY")
        },
        {
          label: "DIY DIX · Blackout",
          value: `${fmt(num(spDix?.dix_pct), 1, "%")} · ${fmt(num(spyBo?.blackout_pct), 0, "%")}`,
          sub: `DIX Z60 ${fmtS(num(spDix?.z_60d), 2, "σ")} · ${str(spyBo?.state) ?? "10b-18"}`,
          tone: num(spyBo?.blackout_pct) !== null && (num(spyBo?.blackout_pct) as number) >= 50 ? "warn" : "neutral",
          onClick: () => openGlossary("constituent_dix")
        }
      ]}
    />
  )
}
