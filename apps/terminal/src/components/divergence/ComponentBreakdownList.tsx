import { Warning } from "@phosphor-icons/react"
import type { QuantDivergenceComponentRecord } from "@/lib/api"
import { formatNumber, formatSigned } from "@/lib/format"
import {
  formatCompactNumber,
  formatStaleExcludedPill,
  isCommercialHedgerComponent,
  toNum,
  toStr
} from "./divergenceHelpers"

function formatOptionWallStrike(val: number): string {
  const abs = Math.abs(val)
  if (abs < 1) return formatNumber(val, 4)
  if (abs < 10) return formatNumber(val, 3)
  return formatNumber(val, 1)
}

function humanizeToken(raw: string | null): string {
  if (!raw) return "—"
  return raw
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (m) => m.toUpperCase())
}

function StaleExcludedBadge({
  compKey,
  comp,
  isId
}: {
  readonly compKey: string
  readonly comp: QuantDivergenceComponentRecord
  readonly isId: boolean
}) {
  if (comp.excludedStale !== true) return null
  const pill = formatStaleExcludedPill(compKey, comp.ageHours, isId)
  return (
    <span
      title={pill.title}
      className="font-mono-num mt-1 inline-flex items-center gap-1 rounded-full border border-amber-500/45 bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-800 dark:border-amber-400/40 dark:bg-amber-400/15 dark:text-amber-300"
    >
      <Warning size={10} className="shrink-0" />
      <span>{pill.label}</span>
    </span>
  )
}

export function ComponentBreakdownList({
  title,
  entries,
  isId,
  symbol
}: {
  readonly title: string
  readonly entries: Readonly<Record<string, QuantDivergenceComponentRecord | undefined>>
  readonly isId: boolean
  readonly symbol: string
}) {
  const keys = Object.keys(entries).filter((k) => Boolean(entries[k]))
  if (keys.length === 0) {
    return (
      <div className="rounded-[5px] border border-dashed border-border/70 p-2 text-[10px] text-[var(--ink-muted)]">
        {title}: {isId ? "Data belum tersedia" : "No component readings"}
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
        {title}
      </div>
      {keys.map((key) => {
        const comp: QuantDivergenceComponentRecord = entries[key] ?? {}
        const score = toNum(comp.score)
        const asOf = toStr(comp.asOf)

        if (key === "cotSmartMoney") {
          const z52w = toNum(comp.z52w)
          const net = toNum(comp.net)
          const commercialNet = toNum(comp.commercialNet)
          const swapNet = toNum(comp.swapNet)
          const cat = toStr(comp.category)
          const isCommHedger = isCommercialHedgerComponent(comp, symbol)
          return (
            <div
              key={key}
              className="rounded-[5px] border border-border bg-card/85 px-2.5 py-2 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">
                  {isCommHedger
                    ? isId
                      ? "Hedger Komersial (Prod+Swap)"
                      : "Commercial Hedgers (Prod+Swap)"
                    : isId
                      ? "COT Smart Money (52 Mgg)"
                      : "COT Smart Money (52W)"}
                  {cat ? ` · ${cat.toUpperCase()}` : ""}
                </span>
                <span className="font-mono-num font-semibold text-foreground">
                  {score !== null ? formatSigned(score, 1) : "—"}
                </span>
              </div>
              <div className="font-mono-num mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-[var(--ink-secondary)]">
                <span>Z-52W: {z52w !== null ? `${formatSigned(z52w, 2)}σ` : "—"}</span>
                {commercialNet !== null && (
                  <span>
                    {isId ? "Komersial (Prod+Swap)" : "Commercial (Prod+Swap)"}: {formatCompactNumber(commercialNet)}
                  </span>
                )}
                {swapNet !== null && (
                  <span>
                    {isId ? "Porsi Swap" : "Swap Share"}: {formatCompactNumber(swapNet)}
                  </span>
                )}
                {commercialNet === null && swapNet === null && (
                  <span>Net: {net !== null ? formatCompactNumber(net) : "—"}</span>
                )}
                {asOf && <span className="text-[var(--ink-muted)]">{asOf}</span>}
              </div>
              <StaleExcludedBadge compKey={key} comp={comp} isId={isId} />
            </div>
          )
        }

        if (key === "cmeOptionsSkew") {
          const pcr = toNum(comp.pcr)
          const skewZ = toNum(comp.skewZ)
          const baselineMean = toNum(comp.baselineMean)
          const topCall = toNum(comp.topCallWall)
          const topPut = toNum(comp.topPutWall)
          return (
            <div
              key={key}
              className="rounded-[5px] border border-border bg-card/85 px-2.5 py-2 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">
                  {skewZ !== null
                    ? isId
                      ? "Skew OI Opsi CME (Z-Score)"
                      : "CME Options OI Skew (Z-Scored)"
                    : isId
                      ? "Skew Dinding OI Opsi CME"
                      : "CME Options OI Wall Skew"}
                </span>
                <span className="font-mono-num font-semibold text-foreground">
                  {score !== null ? formatSigned(score, 1) : "—"}
                </span>
              </div>
              <div className="font-mono-num mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-[var(--ink-secondary)]">
                {skewZ !== null && <span>Skew Z: {formatSigned(skewZ, 2)}σ</span>}
                {baselineMean !== null && (
                  <span>
                    {isId ? "Baseline" : "Base"}: {formatSigned(baselineMean, 2)}
                  </span>
                )}
                <span>PCR: {pcr !== null ? formatNumber(pcr, 2) : "—"}</span>
                <span>Call Wall: {topCall !== null ? formatOptionWallStrike(topCall) : "—"}</span>
                <span>Put Wall: {topPut !== null ? formatOptionWallStrike(topPut) : "—"}</span>
                {asOf && <span className="text-[var(--ink-muted)]">{asOf}</span>}
              </div>
              <StaleExcludedBadge compKey={key} comp={comp} isId={isId} />
            </div>
          )
        }

        if (key === "cotLeveragedSpeculators" || key === "cotRetailCrowding") {
          const z52w = toNum(comp.z52w)
          const net = toNum(comp.net)
          const cat = toStr(comp.category)
          const isLev = key === "cotLeveragedSpeculators" || cat?.toLowerCase() === "lev"
          return (
            <div
              key={key}
              className="rounded-[5px] border border-border bg-card/85 px-2.5 py-2 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">
                  {isLev
                    ? isId
                      ? "Spekulan Berleverage (HF/CTA)"
                      : "Leveraged Speculators (HF/CTA)"
                    : isId
                      ? "CFTC Non-Rep / Crowding Ritel"
                      : "CFTC Non-Rep / Retail Crowding"}
                  {cat ? ` · ${cat.toUpperCase()}` : ""}
                </span>
                <span className="font-mono-num font-semibold text-foreground">
                  {score !== null ? formatSigned(score, 1) : "—"}
                </span>
              </div>
              <div className="font-mono-num mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-[var(--ink-secondary)]">
                <span>Z-52W: {z52w !== null ? `${formatSigned(z52w, 2)}σ` : "—"}</span>
                <span>Net: {net !== null ? formatCompactNumber(net) : "—"}</span>
                {asOf && <span className="text-[var(--ink-muted)]">{asOf}</span>}
              </div>
              <StaleExcludedBadge compKey={key} comp={comp} isId={isId} />
            </div>
          )
        }

        if (key === "cnnFearGreed") {
          const val = toNum(comp.value)
          return (
            <div
              key={key}
              className="rounded-[5px] border border-border bg-card/85 px-2.5 py-2 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">CNN Fear &amp; Greed</span>
                <span className="font-mono-num font-semibold text-foreground">
                  {score !== null ? formatSigned(score, 1) : "—"}
                </span>
              </div>
              <div className="font-mono-num mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-[var(--ink-secondary)]">
                <span>
                  {isId ? "Indeks" : "Index"}: {val !== null ? `${formatNumber(val, 1)} / 100` : "—"}
                </span>
                {asOf && <span className="text-[var(--ink-muted)]">{asOf}</span>}
              </div>
              <StaleExcludedBadge compKey={key} comp={comp} isId={isId} />
            </div>
          )
        }

        if (key === "spotEtfFlow") {
          const z5d = toNum(comp.z5d)
          const z20d = toNum(comp.z20d)
          const etfKey = toStr(comp.etfKey)
          return (
            <div
              key={key}
              className="rounded-[5px] border border-border bg-card/85 px-2.5 py-2 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">
                  {isId ? "Arus Spot ETF (5H / 20H)" : "Spot ETF Flow Z (5D / 20D)"}
                  {etfKey ? ` · ${etfKey}` : ""}
                </span>
                <span className="font-mono-num font-semibold text-foreground">
                  {score !== null ? formatSigned(score, 1) : "—"}
                </span>
              </div>
              <div className="font-mono-num mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-[var(--ink-secondary)]">
                <span>5D Z: {z5d !== null ? `${formatSigned(z5d, 2)}σ` : "—"}</span>
                <span>20D Z: {z20d !== null ? `${formatSigned(z20d, 2)}σ` : "—"}</span>
                {asOf && <span className="text-[var(--ink-muted)]">{asOf}</span>}
              </div>
              <StaleExcludedBadge compKey={key} comp={comp} isId={isId} />
            </div>
          )
        }

        if (key === "okxFunding") {
          const ann = toNum(comp.fundingAnnPct)
          return (
            <div
              key={key}
              className="rounded-[5px] border border-border bg-card/85 px-2.5 py-2 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">
                  {isId ? "OKX Funding Rate (Tahunan)" : "OKX Annualized Funding"}
                </span>
                <span className="font-mono-num font-semibold text-foreground">
                  {score !== null ? formatSigned(score, 1) : "—"}
                </span>
              </div>
              <div className="font-mono-num mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-[var(--ink-secondary)]">
                <span>Ann: {ann !== null ? `${formatSigned(ann, 2)}%` : "—"}</span>
                {asOf && <span className="text-[var(--ink-muted)]">{asOf}</span>}
              </div>
              <StaleExcludedBadge compKey={key} comp={comp} isId={isId} />
            </div>
          )
        }

        if (key === "okxLiqImbalance") {
          const longUsd = toNum(comp.longLiqUsd)
          const shortUsd = toNum(comp.shortLiqUsd)
          return (
            <div
              key={key}
              className="rounded-[5px] border border-border bg-card/85 px-2.5 py-2 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">
                  {isId ? "Imbalance Likuidasi OKX 7H" : "OKX 7D Liquidation Imbalance"}
                </span>
                <span className="font-mono-num font-semibold text-foreground">
                  {score !== null ? formatSigned(score, 1) : "—"}
                </span>
              </div>
              <div className="font-mono-num mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-[var(--ink-secondary)]">
                <span>Long Liq: {longUsd !== null ? `$${formatCompactNumber(longUsd)}` : "—"}</span>
                <span>Short Liq: {shortUsd !== null ? `$${formatCompactNumber(shortUsd)}` : "—"}</span>
                {asOf && <span className="text-[var(--ink-muted)]">{asOf}</span>}
              </div>
              <StaleExcludedBadge compKey={key} comp={comp} isId={isId} />
            </div>
          )
        }

        if (key === "cotManagedMoney") {
          const z52w = toNum(comp.z52w)
          const net = toNum(comp.net)
          const cat = toStr(comp.category)
          return (
            <div
              key={key}
              className="rounded-[5px] border border-border bg-card/85 px-2.5 py-2 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">
                  {isId ? "COT Managed Money (Funds/CTA)" : "COT Managed Money (Funds/CTAs)"}
                  {cat ? ` · ${cat.toUpperCase()}` : ""}
                </span>
                <span className="font-mono-num font-semibold text-foreground">
                  {score !== null ? formatSigned(score, 1) : "—"}
                </span>
              </div>
              <div className="font-mono-num mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-[var(--ink-secondary)]">
                <span>Z-52W: {z52w !== null ? `${formatSigned(z52w, 2)}σ` : "—"}</span>
                <span>Net: {net !== null ? formatCompactNumber(net) : "—"}</span>
                {asOf && <span className="text-[var(--ink-muted)]">{asOf}</span>}
              </div>
              <StaleExcludedBadge compKey={key} comp={comp} isId={isId} />
            </div>
          )
        }

        if (key === "cmeRnsk") {
          const rnsk = toNum(comp.rnsk)
          const skew25 = toNum(comp.skew25dPct)
          const ivAtm = toNum(comp.ivAtmPct)
          const prod = toStr(comp.productCode)
          const rnskState = toStr(comp.rnskState) ?? toStr(comp.curveRegime)
          return (
            <div
              key={key}
              className="rounded-[5px] border border-border bg-card/85 px-2.5 py-2 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">
                  {isId ? "CME RNSK (Skew Opsi)" : "CME Options RNSK"}
                  {prod ? ` · ${prod}` : ""}
                </span>
                <span className="font-mono-num font-semibold text-foreground">
                  {score !== null ? formatSigned(score, 1) : "—"}
                </span>
              </div>
              <div className="font-mono-num mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-[var(--ink-secondary)]">
                <span>RNSK: {rnsk !== null ? formatSigned(rnsk, 3) : "—"}</span>
                {skew25 !== null && <span>25d Skew: {formatSigned(skew25, 2)}pp</span>}
                {ivAtm !== null && <span>ATM IV: {formatNumber(ivAtm, 1)}%</span>}
                {rnskState && <span>{humanizeToken(rnskState)}</span>}
                {asOf && <span className="text-[var(--ink-muted)]">{asOf}</span>}
              </div>
              <StaleExcludedBadge compKey={key} comp={comp} isId={isId} />
            </div>
          )
        }

        if (key === "deribitSurface") {
          const dvol = toNum(comp.dvolClose)
          const rr25 = toNum(comp.rr25_30d)
          const vrp = toNum(comp.vrp30d)
          const slope = toNum(comp.ivTermSlope30_7)
          const regime = toStr(comp.regime)
          return (
            <div
              key={key}
              className="rounded-[5px] border border-border bg-card/85 px-2.5 py-2 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">
                  {isId ? "Permukaan Opsi Deribit" : "Deribit Options Surface"}
                </span>
                <span className="font-mono-num font-semibold text-foreground">
                  {score !== null ? formatSigned(score, 1) : "—"}
                </span>
              </div>
              <div className="font-mono-num mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-[var(--ink-secondary)]">
                {dvol !== null && <span>DVOL: {formatNumber(dvol, 1)}</span>}
                {rr25 !== null && <span>RR25: {formatSigned(rr25, 1)}pp</span>}
                {vrp !== null && <span>VRP30: {formatSigned(vrp, 1)}pp</span>}
                {slope !== null && <span>Slope: {formatSigned(slope, 1)}pp</span>}
                {regime && <span>{humanizeToken(regime)}</span>}
                {asOf && <span className="text-[var(--ink-muted)]">{asOf}</span>}
              </div>
              <StaleExcludedBadge compKey={key} comp={comp} isId={isId} />
            </div>
          )
        }

        if (key === "onchainNetflow") {
          const nf7d = toNum(comp.netflow7dUsdM)
          const nfZ = toNum(comp.netflowZ90d)
          const mvrvZ = toNum(comp.mvrvZ365d)
          const st = toStr(comp.state)
          return (
            <div
              key={key}
              className="rounded-[5px] border border-border bg-card/85 px-2.5 py-2 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">
                  {isId ? "Netflow Bursa & MVRV On-Chain" : "On-Chain Exchange Netflow & MVRV"}
                </span>
                <span className="font-mono-num font-semibold text-foreground">
                  {score !== null ? formatSigned(score, 1) : "—"}
                </span>
              </div>
              <div className="font-mono-num mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-[var(--ink-secondary)]">
                {nf7d !== null && <span>7D Flow: {formatSigned(nf7d, 1)}M</span>}
                {nfZ !== null && <span>Z-90D: {formatSigned(nfZ, 2)}σ</span>}
                {mvrvZ !== null && <span>MVRV Z: {formatSigned(mvrvZ, 2)}σ</span>}
                {st && <span>{humanizeToken(st)}</span>}
                {asOf && <span className="text-[var(--ink-muted)]">{asOf}</span>}
              </div>
              <StaleExcludedBadge compKey={key} comp={comp} isId={isId} />
            </div>
          )
        }

        if (key === "f13EtfCrowding") {
          const pcr = toNum(comp.putCallRatio)
          const pcrZ = toNum(comp.putCallZ)
          const etfSym = toStr(comp.symbol)
          const st = toStr(comp.state)
          return (
            <div
              key={key}
              className="rounded-[5px] border border-border bg-card/85 px-2.5 py-2 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">
                  {isId ? "Kepadatan 13F ETF" : "SEC 13F ETF Crowding"}
                  {etfSym ? ` · ${etfSym}` : ""}
                </span>
                <span className="font-mono-num font-semibold text-foreground">
                  {score !== null ? formatSigned(score, 1) : "—"}
                </span>
              </div>
              <div className="font-mono-num mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-[var(--ink-secondary)]">
                <span>P/C: {pcr !== null ? `${formatNumber(pcr, 2)}x` : "—"}</span>
                {pcrZ !== null && <span>Z-PCR: {formatSigned(pcrZ, 2)}σ</span>}
                {st && <span>{humanizeToken(st)}</span>}
                {asOf && <span className="text-[var(--ink-muted)]">{asOf}</span>}
              </div>
              <StaleExcludedBadge compKey={key} comp={comp} isId={isId} />
            </div>
          )
        }

        if (key === "insiderBuySellRatio") {
          const ratio = toNum(comp.ratio)
          const buys = toNum(comp.buyCount)
          const sells = toNum(comp.sellCount)
          const st = toStr(comp.state)
          return (
            <div
              key={key}
              className="rounded-[5px] border border-border bg-card/85 px-2.5 py-2 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">
                  {isId ? "Rasio Beli/Jual Form 4 Insider" : "SEC Form 4 Insider Buy/Sell Ratio"}
                </span>
                <span className="font-mono-num font-semibold text-foreground">
                  {score !== null ? formatSigned(score, 1) : "—"}
                </span>
              </div>
              <div className="font-mono-num mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-[var(--ink-secondary)]">
                <span>P/S: {ratio !== null ? `${formatNumber(ratio, 3)}x` : "—"}</span>
                {(buys !== null || sells !== null) && (
                  <span>
                    B/S: {buys ?? "—"}/{sells ?? "—"}
                  </span>
                )}
                {st && <span>{humanizeToken(st)}</span>}
                {asOf && <span className="text-[var(--ink-muted)]">{asOf}</span>}
              </div>
              <StaleExcludedBadge compKey={key} comp={comp} isId={isId} />
            </div>
          )
        }

        if (key === "breadthDivergence") {
          const advSpread = toNum(comp.pctAdvancingSpreadPp)
          const ma50Spread = toNum(comp.pctAboveMa50SpreadPp)
          const st = toStr(comp.state)
          return (
            <div
              key={key}
              className="rounded-[5px] border border-border bg-card/85 px-2.5 py-2 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">
                  {isId ? "Divergensi Breadth SPX vs NDX" : "SPX vs NDX Breadth Divergence"}
                </span>
                <span className="font-mono-num font-semibold text-foreground">
                  {score !== null ? formatSigned(score, 1) : "—"}
                </span>
              </div>
              <div className="font-mono-num mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-[var(--ink-secondary)]">
                {advSpread !== null && <span>Adv Spread: {formatSigned(advSpread, 1)} pp</span>}
                {ma50Spread !== null && <span>50DMA Spread: {formatSigned(ma50Spread, 1)} pp</span>}
                {st && <span>{humanizeToken(st)}</span>}
                {asOf && <span className="text-[var(--ink-muted)]">{asOf}</span>}
              </div>
              <StaleExcludedBadge compKey={key} comp={comp} isId={isId} />
            </div>
          )
        }

        if (key === "cryptoFearGreed") {
          const val = toNum(comp.value)
          return (
            <div
              key={key}
              className="rounded-[5px] border border-border bg-card/85 px-2.5 py-2 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">
                  {isId ? "Crypto Fear & Greed" : "Crypto Fear & Greed Index"}
                </span>
                <span className="font-mono-num font-semibold text-foreground">
                  {score !== null ? formatSigned(score, 1) : "—"}
                </span>
              </div>
              <div className="font-mono-num mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-[var(--ink-secondary)]">
                <span>
                  {isId ? "Indeks" : "Index"}: {val !== null ? `${formatNumber(val, 1)} / 100` : "—"}
                </span>
                {asOf && <span className="text-[var(--ink-muted)]">{asOf}</span>}
              </div>
              <StaleExcludedBadge compKey={key} comp={comp} isId={isId} />
            </div>
          )
        }

        return (
          <div
            key={key}
            className="rounded-[5px] border border-border bg-card/85 px-2.5 py-1.5 text-[11px]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-foreground">{humanizeToken(key)}</span>
              <span className="font-mono-num font-semibold text-foreground">
                {score !== null ? formatSigned(score, 1) : "—"}
              </span>
            </div>
            {asOf && (
              <div className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-muted)]">{asOf}</div>
            )}
            <StaleExcludedBadge compKey={key} comp={comp} isId={isId} />
          </div>
        )
      })}
    </div>
  )
}
