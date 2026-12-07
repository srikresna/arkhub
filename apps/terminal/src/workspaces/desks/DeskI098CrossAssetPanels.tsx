import type { ReactNode } from "react"
import { ArrowSquareOut, Compass, Cube, CurrencyBtc, GlobeHemisphereWest, ShieldCheck } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { formatMofYenBillions } from "@/lib/i096Format"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { formatHashRateTh, formatVenueName, humanizeDeskToken, joinDeskSub } from "./deskFormat"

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

function extractSeriesKey(r: Rec): string | null {
  return str(r.seriesId ?? r.series_id ?? r.metricKey ?? r.metric_key)?.toUpperCase() ?? null
}

export function findSeriesExact(rows: readonly Rec[], ...exactKeys: readonly string[]): number | null {
  for (const key of exactKeys) {
    const target = key.toUpperCase()
    for (const r of rows) {
      if (extractSeriesKey(r) === target) {
        const val = num(r.value)
        if (val !== null) return val
      }
    }
  }
  return null
}

export function findSeries(rows: readonly Rec[], idOrMatch: string): number | null {
  const exact = findSeriesExact(rows, idOrMatch)
  if (exact !== null) return exact
  const target = idOrMatch.toUpperCase()
  for (const r of rows) {
    const sid = extractSeriesKey(r)
    if (sid && sid.includes(target)) {
      const val = num(r.value)
      if (val !== null) return val
    }
  }
  return null
}

const ETH_BURN_PCT_KEYS = ["ETH_NET_ISSUANCE_ANN_D7_PCT", "ETH_NET_ISSUANCE_ANN_7D_PCT", "ETH_NET_ISSUANCE_ANN_D30_PCT", "ETH_NET_ISSUANCE_ANN_30D_PCT", "ETH_NET_ISSUANCE_ANN_D1_PCT", "ETH_NET_ISSUANCE_ANN_24H_PCT"] as const
const ETH_BURN_ETH_KEYS = ["ETH_SUPPLY_NET_CHANGE_D7_ETH", "ETH_SUPPLY_NET_CHANGE_7D_ETH", "ETH_SUPPLY_NET_CHANGE_D30_ETH", "ETH_SUPPLY_NET_CHANGE_30D_ETH", "ETH_SUPPLY_NET_CHANGE_D1_ETH", "ETH_SUPPLY_NET_CHANGE_24H_ETH"] as const

function resolveEthBurnEntry(rows: readonly Rec[]): { readonly value: number; readonly kind: "pct" | "eth"; readonly sid: string } | null {
  for (const key of ETH_BURN_PCT_KEYS) {
    const v = findSeriesExact(rows, key)
    if (v !== null) return { value: v, kind: "pct", sid: `CRYPTO_FUND:${key}` }
  }
  for (const key of ETH_BURN_ETH_KEYS) {
    const v = findSeriesExact(rows, key)
    if (v !== null) return { value: v, kind: "eth", sid: `CRYPTO_FUND:${key}` }
  }
  for (const r of rows) {
    const sid = extractSeriesKey(r) ?? ""
    const val = num(r.value)
    if (val === null) continue
    if (sid.startsWith("ETH_NET_ISSUANCE_ANN_")) return { value: val, kind: "pct", sid: `CRYPTO_FUND:${sid}` }
    if (sid.startsWith("ETH_SUPPLY_NET_CHANGE_")) return { value: val, kind: "eth", sid: `CRYPTO_FUND:${sid}` }
  }
  for (const r of rows) {
    const src = str(r.source)?.toLowerCase() ?? ""
    const sid = extractSeriesKey(r) ?? ""
    const val = num(r.value)
    if (val !== null && src === "ultrasound" && sid !== "ETH_SUPPLY_TOTAL_ETH") {
      return { value: val, kind: sid.endsWith("_PCT") ? "pct" : "eth", sid: `CRYPTO_FUND:${sid}` }
    }
  }
  return null
}

function fmtSignedUsdB(vM: number | null, d = 1): string {
  if (vM === null) return "—"
  const b = vM / 1000
  return `${b > 0 ? "+" : b < 0 ? "-" : ""}$${Math.abs(b).toFixed(d)}B`
}

export function findEthBurnMetric(rows: readonly Rec[]): { readonly value: number; readonly kind: "pct" | "eth" } | null {
  const hit = resolveEthBurnEntry(rows)
  return hit ? { value: hit.value, kind: hit.kind } : null
}

export function findFinraShortPosition(
  rows: readonly Rec[]
): { readonly value: number; readonly symbol: string | null } | null {
  const candidates: { readonly value: number; readonly symbol: string | null }[] = []
  for (const r of rows) {
    const sid = extractSeriesKey(r)
    if (sid === "FINRA_SHORT_POSITION") {
      const val = num(r.value)
      if (val !== null) {
        candidates.push({ value: val, symbol: str(r.symbol)?.toUpperCase() ?? null })
      }
    }
  }
  if (candidates.length === 0) return null
  return candidates.find((c) => c.symbol === "SPY") ?? candidates[0]
}

export function fmtCompactShares(v: number | null): string {
  if (v === null) return "—"
  const abs = Math.abs(v)
  const sign = v < 0 ? "-" : ""
  if (abs >= 1e9) return `${sign}${(abs / 1e9).toFixed(2)}B sh`
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(1)}M sh`
  if (abs >= 1e3) return `${sign}${(abs / 1e3).toFixed(1)}K sh`
  return `${sign}${Math.round(abs).toLocaleString("en-US")} sh`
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
          </CardTitle>
          <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            {isId ? "Per" : "As of"} {asOf}
          </span>
        </div>
        <CardDescription>{desc}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {!hasData ? (
          <div className="rounded-[6px] border border-dashed border-border bg-secondary/15 px-3 py-3 text-xs text-[var(--ink-secondary)]">
            {isId
              ? "Data cross-asset institusional menunggu sinkronisasi pembaruan terbaru."
              : "Institutional cross-asset telemetry is awaiting the next publication refresh."}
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
                    <div className="font-mono-num mt-0.5 text-[10px] leading-snug break-words text-[var(--ink-secondary)]">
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
  const ethTvl =
    findSeriesExact(cfMetrics, "TVL_ETHEREUM_USD") ??
    findSeries(cfMetrics, "ETH_TVL") ??
    findSeries(cfMetrics, "DEFILLAMA_ETH_TVL")
  const lidoApr = findSeriesExact(cfMetrics, "ETH_LIDO_STETH_APR_PCT", "ETH_LIDO_STETH_APY_30D_PCT", "LIDO_STETH_APR_PCT")
  const l2L1Ratio = findSeriesExact(cfMetrics, "TVL_L2_L1_RATIO")
  const ethBurnEntry = resolveEthBurnEntry(cfMetrics)
  const ethBurnSid = ethBurnEntry?.sid ?? "CRYPTO_FUND:BTC_MEMPOOL_FEE_FASTEST_SATVB"
  const blobVal = findSeriesExact(cfMetrics, "ETH_BLOB_ROLLUP_TOTAL_BLOBS") ?? findSeries(cfMetrics, "ROLLUP_TOTAL_BLOBS")
  const mempoolFee = findSeriesExact(cfMetrics, "BTC_MEMPOOL_FEE_FASTEST_SATVB") ?? findSeries(cfMetrics, "MEMPOOL_FEE_FASTEST")
  const cryptoFng = findSeriesExact(cfMetrics, "CRYPTO_FNG") ?? findSeries(cfMetrics, "FEAR_GREED")
  const btcB = num(btcBasis?.basis_vs_sofr_pct)
  const ethB = num(ethBasis?.basis_vs_sofr_pct)
  const ethBurnDisplay = ethBurnEntry
    ? ethBurnEntry.kind === "pct"
      ? fmtS(ethBurnEntry.value, 2, "% ann")
      : fmtS(ethBurnEntry.value, 0, " ETH")
    : fmt(mempoolFee, 0, " sat/vB")

  return (
    <DeskShell
      icon={<CurrencyBtc size={16} className="text-[var(--accent-phi)]" />}
      title={isId ? "Kripto Institusional · Hyperliquid, On-Chain Siklus & CME Basis vs SOFR" : "Crypto Institutional · Hyperliquid, On-Chain Cycles & CME Basis vs SOFR"}
      desc={isId ? "Funding multi-venue (Binance Perp, Bybit Perp, Hyperliquid), Puell Multiple & Hash Ribbons, DeFiLlama ETH/L2/Lido, Ultrasound/Blobscan/Mempool, F&G & CME Basis." : "Multi-venue funding (Binance Perp, Bybit Perp, Hyperliquid), Puell Multiple & Hash Ribbons, DeFiLlama ETH/L2/Lido, Ultrasound/Blobscan/Mempool, F&G & CME Basis."}
      asOf={str(root?.asOf) ?? asOfUtc?.slice(0, 10) ?? "—"}
      isId={isId}
      hasData={Boolean(root)}
      tiles={[
        {
          label: "Puell · HashRate",
          value: fmt(puell, 2, "x"),
          sub: formatHashRateTh(num(btcOn?.hashRate)) ?? "CoinMetrics",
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
          sub: joinDeskSub(
            `Lido ${fmt(lidoApr, 2, "%")} APR`,
            l2L1Ratio !== null ? `L2/L1 ${(l2L1Ratio * 100).toFixed(1)}%` : null
          ),
          onClick: () => openSeriesProvenance("CRYPTO_FUND:TVL_ETHEREUM_USD")
        },
        {
          label: "Burn · Blob · Mempool",
          value: ethBurnDisplay,
          sub: `Blob ${fmt(blobVal, 0)} · Mem ${fmt(mempoolFee, 0, " s/vB")}`,
          onClick: () => openSeriesProvenance(ethBurnSid)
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
          sub: joinDeskSub(`ETH ${fmtS(ethB, 2, "%")}`, humanizeDeskToken(str(btcBasis?.state), "CME")),
          tone: btcB === null ? "neutral" : btcB >= 8 ? "warn" : btcB < 0 ? "loss" : "profit",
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
                {hlRows.map((r, idx) => (
                  <tr key={`${str(r.coin) ?? "C"}-${str(r.venue) ?? idx}`}>
                    <td className="px-2.5 py-1 font-semibold text-foreground">{str(r.coin) ?? "—"}</td>
                    <td className="px-2.5 py-1 text-[var(--ink-secondary)]">{formatVenueName(str(r.venue), "Composite")}</td>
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
  const energyBm = asArr(comm?.energyBasisMomentum).filter(
    (e) => num(e.annBasisPct) !== null || num(e.bm20dPct) !== null
  )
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
  const rigsUs =
    findSeriesExact(rigs, "BAKER_US_TOTAL_RIGS") ??
    findSeries(rigs, "US_TOTAL") ??
    num(rigs[0]?.value)
  const goldDeliveries = deliveries.filter(
    (r) => str(r.metal)?.toUpperCase().includes("GOLD") && num(r.mtdCumulative) !== null
  )
  const gcMtdTotal =
    goldDeliveries.length > 0
      ? goldDeliveries.reduce((acc, r) => acc + (num(r.mtdCumulative) ?? 0), 0)
      : null

  return (
    <DeskShell
      icon={<Cube size={16} className="text-[var(--accent-phi)]" />}
      title={isId ? "Komoditas & Siklus Fisik · EIA WPSR/STEO, Baker Hughes, COMEX MTD, Lease/GSR & Impuls Kredit Tiongkok" : "Physical Commodities & Cycle · EIA WPSR/STEO, Baker Hughes, COMEX MTD, Lease/GSR & China Credit Impulse"}
      desc={isId ? "Neraca produksi/kilang/OPEC EIA, rig aktif mingguan Baker Hughes, pengiriman MTD COMEX, tingkat sewa logam tersirat, BIS Credit-to-GDP & OECD CLI." : "EIA production/refinery/OPEC balance, Baker Hughes NA weekly rigs, COMEX MTD delivery notices, implied metals lease & GSR, BIS Credit-to-GDP & OECD CLI."}
      asOf={str(root?.asOf) ?? asOfUtc?.slice(0, 10) ?? "—"}
      isId={isId}
      hasData={Boolean(root)}
      tiles={[
        {
          label: "EIA WPSR · STEO OPEC",
          value: usProd !== null ? `${(usProd / 1000).toFixed(2)} Mb/d` : fmt(refUtil, 1, "%"),
          sub: `Ref ${fmt(refUtil, 1, "%")} · OPEC Spare ${fmt(opecSpare, 2, " Mb/d")}`,
          onClick: () => openSeriesProvenance("EIA:CRUDE_PROD_KBD")
        },
        {
          label: "Baker Hughes NA Rigs",
          value: rigsUs !== null ? `${Math.round(rigsUs)} rigs` : "—",
          sub: str(rigs[0]?.ts) ?? "Weekly NA Rig Count",
          onClick: () => openSeriesProvenance("COMMOD_ALT:BAKER_US_TOTAL_RIGS")
        },
        {
          label: "COMEX MTD Delivery",
          value: gcMtdTotal !== null ? `${Math.round(gcMtdTotal).toLocaleString("en-US")} lots` : "—",
          sub:
            goldDeliveries.length > 0
              ? joinDeskSub(
                  isId ? "Emas COMEX" : "COMEX Gold",
                  `${goldDeliveries.length} ${isId ? "kontrak" : goldDeliveries.length === 1 ? "contract" : "contracts"}`
                )
              : "Issues & Stops PDF",
          onClick: () => openSeriesProvenance("COMMOD_ALT:COMEX_GOLD_MTD")
        },
        {
          label: "DIY Metals Lease",
          value: `GC ${fmtS(num(gcLease?.implied_lease_pct), 2, "%")}`,
          sub: joinDeskSub(`SI ${fmtS(num(siLease?.implied_lease_pct), 2, "%")}`, humanizeDeskToken(str(gcLease?.state), "SOFR−Carry")),
          tone: num(gcLease?.implied_lease_pct) !== null && (num(gcLease?.implied_lease_pct) as number) >= 1 ? "warn" : "neutral",
          onClick: () => openSeriesProvenance("DIY:GC_IMPLIED_LEASE_PCT")
        },
        {
          label: "Gold–Silver Ratio",
          value: fmt(num(gsr?.gsr), 2, "x"),
          sub: joinDeskSub(`Z252 ${fmtS(num(gsr?.z_252d), 2, "σ")}`, humanizeDeskToken(str(gsr?.state), "GSR")),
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
      extra={
        energyBm.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 rounded-[6px] border border-border/70 bg-secondary/20 px-3 py-2">
            <span className="font-mono-num text-[10px] font-semibold text-[var(--accent-phi)] uppercase">
              {isId ? "Basis-Momentum Energi" : "Energy Basis-Momentum"}
            </span>
            {energyBm.map((e, idx) => (
              <span key={str(e.symbol) ?? idx} className="font-mono-num rounded border border-border bg-card px-2 py-0.5 text-[10px] text-foreground">
                <strong>{str(e.symbol) ?? "—"}</strong> · Basis {fmtS(num(e.annBasisPct), 1, "%")} · BM20 {fmtS(num(e.bm20dPct), 2, "pp")}
                {str(e.regime) ? ` · ${humanizeDeskToken(str(e.regime), "")}` : ""}
              </span>
            ))}
          </div>
        ) : null
      }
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
      const rec = asRec(block)
      const top = asArr(rec?.contracts)[0]
      if (top) pmContracts.push({ ...top, theme, impliedMean: rec?.impliedMean ?? null })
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
      title={isId ? "FX Global & Arus Kedaulatan · TIC Ekuitas/Korporasi, Swap CB, UK ONS/BoE, Intervensi MoF & Pasar Prediksi" : "Global FX & Sovereign Flows · TIC Equity/Corp, CB Swaps, UK ONS/BoE, MoF FX Intervention & Prediction Markets"}
      desc={isId ? "Arus masuk modal asing TIC, likuiditas swap Fed CB (SWPT), inflasi jasa/upah UK ONS, UK 10Y breakeven/M4/KPR BoE, BIS REER UK, intervensi JPY MoF, dan peluang Kalshi/Polymarket." : "TIC foreign equity/corp inflows, Fed CB liquidity swaps (SWPT), UK ONS services CPI/wages/PSNB, BoE UK 10Y breakeven/mortgages/M4, BIS UK REER, Japan MoF intervention & Kalshi/Polymarket odds."}
      asOf={str(root?.asOf) ?? asOfUtc?.slice(0, 10) ?? "—"}
      isId={isId}
      hasData={Boolean(root)}
      tiles={[
        {
          label: "TIC Equity · Corp",
          value: fmtSignedUsdB(ticEq, 1),
          sub: `Corp ${fmtSignedUsdB(ticCorp, 1)}`,
          onClick: () => openSeriesProvenance("TIC:EQUITY_NET_TOTAL")
        },
        {
          label: "Fed CB Swaps (SWPT)",
          value: swpt !== null ? `${swpt < 0 ? "-" : ""}$${(Math.abs(swpt) / 1000).toFixed(2)}B` : "—",
          sub: isId ? "Likuiditas Dolar CB" : "Fed CB Liquidity Swaps",
          tone: swpt === null ? "neutral" : swpt >= 5000 ? "loss" : "profit",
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
          label: "BoE UK 10Y BEI",
          value: fmt(findSeries(boeBisRows, "GLOBAL:UK_BEI_10Y"), 2, "%"),
          sub: "BoE IADB · Mortgages & M4",
          onClick: () => openSeriesProvenance("GLOBAL:UK_BEI_10Y")
        },
        {
          label: "MoF FX Intervention",
          value: formatMofYenBillions(mofInt),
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
            <button type="button" onClick={() => openGlossary("prediction_market_skew")} className="font-mono-num inline-flex min-h-[36px] cursor-pointer items-center gap-1 text-[10px] font-semibold text-[var(--accent-phi)] uppercase sm:min-h-0">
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
                <span key={`${str(p.ticker) ?? idx}`} title={rawTitle} className="font-mono-num rounded border border-border bg-card px-2 py-0.5 text-[10px] text-foreground">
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
  const marginDebt =
    findSeriesExact(eqMetrics, "FINRA_MARGIN_DEBIT_M") ??
    findSeries(eqMetrics, "MARGIN_DEBT") ??
    findSeries(eqMetrics, "DEBIT_BALANCES")
  const shortInt = findFinraShortPosition(eqMetrics)
  const cape = findSeriesExact(eqMetrics, "SHILLER_CAPE") ?? findSeries(eqMetrics, "CAPE")
  const ecy = findSeriesExact(eqMetrics, "SHILLER_ECY") ?? findSeries(eqMetrics, "ECY")
  const rawTsmcYoy = findSeriesExact(eqMetrics, "TSMC_MONTHLY_REV_YOY_PCT", "TSMC_REV_YOY")
  const tsmcYoy = rawTsmcYoy !== null && Math.abs(rawTsmcYoy) <= 300 ? rawTsmcYoy : null

  return (
    <DeskShell
      icon={<ShieldCheck size={16} className="text-[var(--accent-phi)]" />}
      title={isId ? "Struktur Ekuitas & Opsi · CBOE P/C & DSPX, FINRA Margin/SI, Shiller ECY, TSMC, DIY DIX & Blackout" : "Equity & Options Structure · CBOE P/C & DSPX, FINRA Margin/SI, Shiller ECY, TSMC, DIY DIX & Blackout"}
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
          value: marginDebt !== null ? `${marginDebt < 0 ? "-" : ""}$${Math.round(Math.abs(marginDebt) / 1000).toLocaleString("en-US")}B` : "—",
          sub: shortInt
            ? `${shortInt.symbol ? `${shortInt.symbol} ` : ""}SI ${fmtCompactShares(shortInt.value)}`
            : "1997–2026 Margin Debt",
          onClick: () => openSeriesProvenance("EQUITY_ALT:FINRA_MARGIN_DEBIT_M")
        },
        {
          label: "Shiller CAPE · ECY",
          value: `${fmt(cape, 1)}x · ${fmt(ecy, 2, "%")}`,
          sub: "Yale Excess CAPE Yield",
          tone: ecy === null ? "neutral" : ecy <= 1.5 ? "warn" : "profit",
          onClick: () => openGlossary("shiller_ecy")
        },
        {
          label: "TSMC Monthly Rev",
          value: fmtS(tsmcYoy, 1, "% YoY"),
          sub: isId ? "Bellwether Siklus AI/Semi" : "AI / Semi Cycle Bellwether",
          tone: tsmcYoy !== null && tsmcYoy >= 20 ? "profit" : "neutral",
          onClick: () => openSeriesProvenance("EQUITY_ALT:TSMC_MONTHLY_REV_YOY_PCT")
        },
        {
          label: "DIY DIX · Blackout",
          value: `${fmt(num(spDix?.dix_pct), 1, "%")} · ${fmt(num(spyBo?.blackout_pct), 0, "%")}`,
          sub: joinDeskSub(`DIX Z60 ${fmtS(num(spDix?.z_60d), 2, "σ")}`, humanizeDeskToken(str(spyBo?.state), "10b-18")),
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
              const label = (str(r.label) ?? sid ?? "Series").replace(/^US\s+/i, "")
              return (
                <button
                  key={sid ?? idx}
                  type="button"
                  onClick={() => { if (sid) openSeriesProvenance(sid) }}
                  className="font-mono-num cursor-pointer rounded border border-border bg-card px-2 py-0.5 text-[10px] text-foreground hover:border-[var(--accent-phi)]"
                >
                  {label}: <strong>{val !== null ? `${val.toLocaleString("en-US", { maximumFractionDigits: 2 })}${unit ? ` ${unit}` : ""}` : "—"}</strong>
                </button>
              )
            })}
          </div>
        ) : null
      }
    />
  )
}
