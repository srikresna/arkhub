import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowsLeftRight, Info, Warning } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { watchI101Api } from "@/lib/apiI101"
import { buildGexReceipt } from "@/lib/auditReceipts"
import { cn } from "@/lib/utils"
import { AuditMathButton } from "@/components/AuditExportMenu"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  DeribitSurfaceStrip,
  QuantGexProfileChart,
  asNum,
  asRec,
  asStr,
  buildLocalizedGexDisclaimer,
  dealerSignConfidenceMeta,
  formatAssetPrice,
  formatCompactUsdSigned,
  getZeroGammaFlipCaption,
  normalizeDeribitSurface,
  normalizeGexProduct,
  type NormalizedGexProduct
} from "./QuantGexProfileChart"
import { QuantGexDealerSignBadge, QuantGexSignFreeStrip } from "./QuantGexSignSplitStrip"
import { QuantCtaRvTables } from "./QuantCtaRvTables"
import { QuantCharmVannaTimelineCard } from "./QuantCharmVannaTimelineCard"

const CORE_PRODUCT_ORDER: readonly string[] = [
  "ES1",
  "NQ1",
  "XAUUSD",
  "XAGUSD",
  "HG1",
  "CL1",
  "ZN1",
  "PL1",
  "BTCUSD",
  "ETHUSD"
]

const CME_FX_PRODUCT_ORDER: readonly string[] = [
  "EURUSD",
  "USDJPY",
  "GBPUSD",
  "AUDUSD",
  "USDCAD",
  "USDCHF"
]

const NON_IMPACT_GEX_SYMBOLS = new Set<string>(["ZN1", "ZN", "PL1"])
const INVERSE_FX_SYMBOLS = new Set<string>(["USDJPY", "USDCAD", "USDCHF"])

const PRODUCT_PILL_LABELS: Readonly<Record<string, string>> = {
  ES1: "ES1",
  NQ1: "NQ1",
  XAUUSD: "XAUUSD",
  XAGUSD: "XAGUSD",
  HG1: "HG1",
  CL1: "CL1",
  ZN1: "ZN",
  PL1: "PL1",
  BTCUSD: "BTCUSD",
  ETHUSD: "ETHUSD",
  EURUSD: "EURUSD/6E",
  USDJPY: "USDJPY/6J",
  GBPUSD: "GBPUSD/6B",
  AUDUSD: "AUDUSD/6A",
  USDCAD: "USDCAD/6C",
  USDCHF: "USDCHF/6S"
}

export interface QuantGexCtaRvPanelProps {
  readonly defaultProduct?: string
  readonly defaultTableTab?: "cta" | "execution" | "rv"
}

function regimeMeta(
  regime: string,
  isId: boolean
): {
  readonly badge: string
  readonly desc: string
  readonly variant: "profit" | "loss" | "warn" | "secondary"
} {
  const up = regime.toUpperCase()
  if (up === "POS_GAMMA") {
    return {
      badge: isId ? "Gamma Positif" : "Positive Gamma",
      desc: isId ? "Mean-Reversion · Peredam Vol" : "Mean-Reversion · Vol Dampening",
      variant: "profit"
    }
  }
  if (up === "NEG_GAMMA") {
    return {
      badge: isId ? "Gamma Negatif" : "Negative Gamma",
      desc: isId ? "Akselerasi Tren · Vol Mengembang" : "Trend Acceleration · Vol Amplifying",
      variant: "loss"
    }
  }
  if (up === "ALL_POS_GEX") {
    return {
      badge: isId ? "Semua Gamma Positif" : "All Positive Gamma",
      desc: isId ? "Seluruh Kurva Gamma Positif" : "Full-Curve Positive Gamma",
      variant: "profit"
    }
  }
  if (up === "ALL_NEG_GEX") {
    return {
      badge: isId ? "Semua Gamma Negatif" : "All Negative Gamma",
      desc: isId ? "Seluruh Kurva Gamma Negatif" : "Full-Curve Negative Gamma",
      variant: "loss"
    }
  }
  return {
    badge: isId ? "Tidak Tersedia" : "Unavailable",
    desc: isId ? "Opsi CME tidak tersedia" : "CME options unavailable",
    variant: "secondary"
  }
}

function formatOiCompact(val: number | null): string {
  if (val === null) return "-"
  if (val >= 1e6) return `${(val / 1e6).toFixed(2)}M OI`
  if (val >= 1e3) return `${(val / 1e3).toFixed(1)}K OI`
  return `${Math.round(val)} OI`
}

export function QuantGexCtaRvPanel({
  defaultProduct,
  defaultTableTab = "cta"
}: QuantGexCtaRvPanelProps) {
  const { locale, theme, activeSymbol, openGlossary, openAssetDeepDive } = useTerminal()
  const isId = locale === "id"

  const query = useQuery({
    queryKey: ["watch", "i101", "gex-cta"],
    queryFn: ({ signal }) => watchI101Api.gexCta(signal),
    staleTime: 120_000,
    retry: 1
  })

  const gexBundle = asRec(query.data?.gex)
  const gexCtaRoot = asRec(query.data?.gexCta)
  const rawProductsRec = asRec(gexBundle?.products)

  const productsBySymbol = useMemo(() => {
    const map = new Map<string, NormalizedGexProduct>()
    if (!rawProductsRec) return map
    for (const [key, val] of Object.entries(rawProductsRec)) {
      const parsed = normalizeGexProduct(key, val)
      if (parsed) map.set(parsed.symbol, parsed)
    }
    return map
  }, [rawProductsRec])

  const orderedSymbols = useMemo(() => {
    const base = [...CORE_PRODUCT_ORDER, ...CME_FX_PRODUCT_ORDER]
    const seen = new Set<string>(base)
    const extras: string[] = []
    for (const key of productsBySymbol.keys()) {
      if (!seen.has(key)) {
        seen.add(key)
        extras.push(key)
      }
    }
    const all = [...base, ...extras]
    return all.filter((sym) => productsBySymbol.has(sym))
  }, [productsBySymbol])

  const coreSymbols = orderedSymbols.filter((s) => !CME_FX_PRODUCT_ORDER.includes(s))
  const fxSymbols = orderedSymbols.filter((s) => CME_FX_PRODUCT_ORDER.includes(s))

  const [selectedSymbolState, setSelectedSymbolState] = useState<string | null>(null)

  const resolvedSelectedSymbol = useMemo(() => {
    if (selectedSymbolState && productsBySymbol.has(selectedSymbolState)) {
      return selectedSymbolState
    }
    const preferred = (defaultProduct ?? activeSymbol).toUpperCase()
    const mappedPref = preferred === "ZN" ? "ZN1" : preferred
    const prefProd = productsBySymbol.get(mappedPref)
    if (prefProd && prefProd.status === "ok") return prefProd.symbol
    const firstOk = orderedSymbols.find((s) => productsBySymbol.get(s)?.status === "ok")
    if (firstOk) return firstOk
    return orderedSymbols[0] ?? null
  }, [selectedSymbolState, productsBySymbol, defaultProduct, activeSymbol, orderedSymbols])

  const selectedProduct = resolvedSelectedSymbol
    ? productsBySymbol.get(resolvedSelectedSymbol) ?? null
    : null

  const deribitItems = useMemo(() => {
    const raw = query.data?.deribitSummary ?? gexBundle?.deribitSurface
    return normalizeDeribitSurface(raw)
  }, [query.data?.deribitSummary, gexBundle?.deribitSurface])

  const okCount =
    asNum(gexBundle?.okCount) ??
    Array.from(productsBySymbol.values()).filter((p) => p.status === "ok").length
  const totalProducts = asNum(gexBundle?.totalProducts) ?? productsBySymbol.size
  const riskFreePct = asNum(gexBundle?.riskFreeRatePct)
  const bundleProxyDisclaimer = asStr(gexBundle?.proxyDisclaimer)
  const disclaimerText = buildLocalizedGexDisclaimer(selectedProduct, bundleProxyDisclaimer, isId)
  const receiptDisclaimerEn = buildLocalizedGexDisclaimer(selectedProduct, bundleProxyDisclaimer, false)
  const isNegativeCotTilt = (selectedProduct?.dealerSignDiag?.cotTiltMultiplier ?? 1) < 0
  const flipHelperCaption = getZeroGammaFlipCaption(selectedProduct, isId)

  const asOfDisplay = query.data?.asOfUtc ?? asStr(gexBundle?.asOf) ?? asStr(gexCtaRoot?.asOf)

  const handleOpenAssetDeepDive = (sym: string) => {
    if (NON_IMPACT_GEX_SYMBOLS.has(sym.trim().toUpperCase())) return
    openAssetDeepDive(sym)
  }

  const gexReceipt = useMemo(() => {
    if (productsBySymbol.size === 0) return null
    return buildGexReceipt({
      asOf: (asOfDisplay ?? "").slice(0, 10) || "-",
      riskFreeRatePct: riskFreePct,
      charmSignConvention: selectedProduct?.charmSignConvention,
      proxyDisclaimer: receiptDisclaimerEn,
      selectedSymbol: resolvedSelectedSymbol,
      products: Array.from(productsBySymbol.values())
    })
  }, [productsBySymbol, asOfDisplay, riskFreePct, selectedProduct, receiptDisclaimerEn, resolvedSelectedSymbol])

  if (query.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-80 w-full rounded-[6px]" />
        <Skeleton className="h-72 w-full rounded-[6px]" />
      </div>
    )
  }

  if (query.isError) {
    return (
      <div className="hairline-panel flex flex-wrap items-center justify-between gap-2 p-4 text-xs text-[var(--semantic-loss)]">
        <span>
          {isId
            ? "Gagal memuat snapshot Black-76 Dealer GEX, CTA & RV Matrix."
            : "Failed to load Black-76 Dealer GEX, CTA & RV Matrix snapshot."}
        </span>
        <Button size="xs" variant="secondary" onClick={() => query.refetch()}>
          {isId ? "Coba lagi" : "Retry"}
        </Button>
      </div>
    )
  }

  if (!query.data?.available) {
    return (
      <div className="min-w-0 max-w-full space-y-4">
        <FunnelPanel
          title={
            isId
              ? "Black-76 Dealer GEX, Zero-Gamma Flip, CTA & Matriks RV"
              : "Black-76 Dealer GEX, Zero-Gamma Flip, CTA & RV Matrix"
          }
          stage="MAIN"
          glossaryKey="dealer_gex_zero_gamma"
          asOfUtc={asOfDisplay}
        >
          <div className="hairline-subtle flex h-36 items-center justify-center rounded-[4px] px-4 text-center text-xs text-[var(--ink-muted)]">
            {isId
              ? "Menunggu publikasi snapshot quant:gex_cta_execution dari pipeline EOD."
              : "Awaiting quant:gex_cta_execution snapshot from the EOD quant pipeline."}
          </div>
        </FunnelPanel>
        <QuantCharmVannaTimelineCard />
      </div>
    )
  }

  const reg = selectedProduct ? regimeMeta(selectedProduct.regime, isId) : null
  const signConf = selectedProduct?.dealerSignDiag
    ? dealerSignConfidenceMeta(selectedProduct.dealerSignDiag.signConfidence, isId)
    : null
  const isSelectedInverse = selectedProduct
    ? selectedProduct.isInverseQuoted || INVERSE_FX_SYMBOLS.has(selectedProduct.symbol.toUpperCase())
    : false
  const selectedRegimeUpper = selectedProduct?.regime.toUpperCase() ?? ""
  const flipColor =
    !selectedProduct || selectedProduct.flipDistancePct === null
      ? "var(--ink-muted)"
      : selectedRegimeUpper === "POS_GAMMA" || selectedRegimeUpper === "ALL_POS_GEX"
        ? "var(--semantic-profit)"
        : selectedRegimeUpper === "NEG_GAMMA" || selectedRegimeUpper === "ALL_NEG_GEX"
          ? "var(--semantic-loss)"
          : "var(--ink-secondary)"

  const renderPill = (sym: string) => {
    const prod = productsBySymbol.get(sym)
    const isOk = prod?.status === "ok"
    const active = sym === resolvedSelectedSymbol
    const isPos = prod?.regime === "POS_GAMMA" || prod?.regime === "ALL_POS_GEX"
    const isNeg = prod?.regime === "NEG_GAMMA" || prod?.regime === "ALL_NEG_GEX"
    const dotColor = !isOk
      ? "var(--ink-muted)"
      : isPos
        ? "var(--semantic-profit)"
        : isNeg
          ? "var(--semantic-loss)"
          : "var(--accent-phi)"
    return (
      <button
        key={sym}
        type="button"
        onClick={() => setSelectedSymbolState(sym)}
        className={cn(
          "font-mono-num inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[4px] border px-2 py-1 text-[11px] transition-colors sm:min-h-7",
          active
            ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
            : isOk
              ? "border-border bg-secondary/55 text-foreground hover:border-[var(--border-strong)]"
              : "border-border/60 bg-secondary/25 text-[var(--ink-muted)] opacity-70 hover:opacity-100"
        )}
      >
        <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: dotColor }} />
        <span>{PRODUCT_PILL_LABELS[sym] ?? sym}</span>
      </button>
    )
  }

  return (
    <div className="min-w-0 max-w-full space-y-4">
      <FunnelPanel
        title={
          isId
            ? "Black-76 Dealer GEX, Zero-Gamma Flip, Vanna & Charm (Opsi CME + Deribit)"
            : "Black-76 Dealer GEX, Zero-Gamma Flip, Vanna & Charm (CME Options + Deribit)"
        }
        stage="MAIN"
        glossaryKey="dealer_gex_zero_gamma"
        asOfUtc={asOfDisplay}
        beginnerSummary={
          isNegativeCotTilt
            ? isId
              ? "Menghitung eksposur gamma dolar dealer ($ per pergerakan 1%) dari open interest opsi CME menggunakan model Black-76. Karena tilt dealer COT negatif pada produk ini, Di Bawah Flip = Positive Gamma (tilt dealer COT negatif) yang meredam volatilitas; di atas Flip, Gamma Negatif mempercepat tren."
              : "Computes Black-76 dealer dollar gamma exposure ($ per 1% move) across CME options OI. With negative COT dealer tilt on this product, Below Flip = Positive Gamma (negative COT dealer tilt), dampening volatility; above Flip, Negative Gamma accelerates directional moves."
            : isId
              ? "Menghitung eksposur gamma dolar dealer ($ per pergerakan 1%) dari open interest opsi CME menggunakan model Black-76. Di atas Zero-Gamma Flip = Gamma Positif (terbalik untuk pasangan USD/CCY seperti USDJPY, USDCAD, USDCHF atau tilt dealer COT negatif) yang meredam volatilitas; di sisi sebaliknya, Gamma Negatif mempercepat tren."
              : "Computes Black-76 dealer dollar gamma exposure ($ per 1% move) across CME options OI. Above Flip = Positive Gamma (inverted for USD/CCY pairs such as USDJPY, USDCAD, USDCHF or negative COT dealer tilt), dampening volatility; on the opposite side, Negative Gamma accelerates directional moves."
        }
        headerRight={
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="secondary">
              {okCount}/{totalProducts} CME OK
            </Badge>
            {riskFreePct !== null && (
              <Badge variant="outline">r = {riskFreePct.toFixed(2)}%</Badge>
            )}
            {gexReceipt && <AuditMathButton receipt={gexReceipt} />}
          </div>
        }
      >
        <div className="space-y-3.5">
          <div className="flex items-start gap-2 rounded-[5px] border border-[var(--semantic-warn)]/35 bg-[var(--semantic-warn-soft)]/50 px-3 py-2 text-[11px] leading-snug text-foreground">
            <Warning
              size={15}
              className="mt-0.5 shrink-0 text-[var(--semantic-warn)]"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--semantic-warn)] uppercase">
                {isId ? "Catatan Transparansi Proksi Dealer GEX" : "Dealer GEX Proxy Disclosure"}
              </div>
              <p className="text-[11px] text-[var(--ink-secondary)]">
                {disclaimerText}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            {coreSymbols.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono-num mr-1 text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                  CME Core:
                </span>
                {coreSymbols.map(renderPill)}
              </div>
            )}
            {fxSymbols.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono-num mr-1 text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                  CME FX:
                </span>
                {fxSymbols.map(renderPill)}
              </div>
            )}
          </div>

          {selectedProduct && (
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[5px] border border-border bg-secondary/35 px-3 py-2">
                <div className="flex flex-wrap items-center gap-2">
                  {NON_IMPACT_GEX_SYMBOLS.has(selectedProduct.symbol.toUpperCase()) ? (
                    <span className="font-mono-num text-sm font-semibold text-foreground">
                      {PRODUCT_PILL_LABELS[selectedProduct.symbol] ?? selectedProduct.symbol}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleOpenAssetDeepDive(selectedProduct.symbol)}
                      className="font-mono-num cursor-pointer text-sm font-semibold text-[var(--accent-phi)] hover:underline"
                    >
                      {PRODUCT_PILL_LABELS[selectedProduct.symbol] ?? selectedProduct.symbol}
                    </button>
                  )}
                  <Badge variant="outline">
                    {selectedProduct.productCode} → {selectedProduct.underlyingCode}
                  </Badge>
                  {reg && <Badge variant={reg.variant}>{reg.badge}</Badge>}
                  {signConf && (
                    <Badge variant={signConf.variant} className="font-mono-num text-[10px]">
                      {signConf.code}
                    </Badge>
                  )}
                  {isSelectedInverse && (
                    <Badge variant="phi">
                      <ArrowsLeftRight size={11} />
                      <span>Inverse 1/F ({selectedProduct.underlyingCode})</span>
                    </Badge>
                  )}
                </div>
                <div className="font-mono-num flex flex-wrap items-center gap-2 text-[10px] text-[var(--ink-muted)]">
                  {selectedProduct.tradeDate && <span>EOD {selectedProduct.tradeDate}</span>}
                  {selectedProduct.multiplier !== null && (
                    <span>Mult ×{selectedProduct.multiplier.toLocaleString("en-US")}</span>
                  )}
                </div>
              </div>

              {selectedProduct.dealerSignDiag && (
                <QuantGexDealerSignBadge diag={selectedProduct.dealerSignDiag} isId={isId} />
              )}

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                <div className="rounded-[5px] border border-border bg-secondary/45 p-2.5">
                  <div className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                    {isId ? "Harga Spot" : "Spot Price"}
                  </div>
                  <div className="font-mono-num mt-1 text-base font-semibold text-foreground">
                    {formatAssetPrice(selectedProduct.spotPrice, selectedProduct.spotPrice)}
                  </div>
                  <div className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-muted)]">
                    {selectedProduct.isInverseQuoted && selectedProduct.nativeFuturesPrice !== null
                      ? `CME ${selectedProduct.underlyingCode}: ${selectedProduct.nativeFuturesPrice.toFixed(6)}`
                      : `CME ${selectedProduct.underlyingCode}`}
                  </div>
                </div>

                <div className="rounded-[5px] border border-border bg-secondary/45 p-2.5">
                  <div className="font-mono-num flex items-center justify-between gap-1 text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                    <span>Zero-Gamma Flip</span>
                    {isSelectedInverse && (
                      <span className="text-[9px] text-[var(--accent-phi)]">Inverse 1/F</span>
                    )}
                  </div>
                  <div className="font-mono-num mt-1 text-base font-semibold text-[var(--accent-phi)]">
                    {formatAssetPrice(selectedProduct.zeroGammaFlip, selectedProduct.spotPrice)}
                  </div>
                  <div
                    className="font-mono-num mt-0.5 text-[10px] font-medium"
                    style={{ color: flipColor }}
                  >
                    {selectedProduct.flipDistancePct !== null
                      ? `${selectedProduct.flipDistancePct > 0 ? "+" : ""}${selectedProduct.flipDistancePct.toFixed(2)}% vs Flip`
                      : isSelectedInverse
                        ? isId
                          ? "Inverse 1/F · tanpa flip ±25%"
                          : "Inverse 1/F · no flip ±25%"
                        : isId
                          ? "Tanpa flip dalam ±25%"
                          : "No flip within ±25%"}
                  </div>
                  <div className="mt-0.5 text-[9px] leading-tight text-[var(--ink-muted)]">
                    {flipHelperCaption}
                  </div>
                </div>

                <div className="rounded-[5px] border border-border bg-secondary/45 p-2.5">
                  <div className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                    {isId ? "Rezim Gamma" : "Gamma Regime"}
                  </div>
                  <div className="mt-1">
                    {reg && <Badge variant={reg.variant}>{reg.badge}</Badge>}
                  </div>
                  <div className="mt-1 text-[10px] leading-tight text-[var(--ink-secondary)]">
                    {reg?.desc}
                  </div>
                </div>

                <div className="rounded-[5px] border border-border bg-secondary/45 p-2.5">
                  <div className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                    Call Wall / Put Wall
                  </div>
                  <div className="font-mono-num mt-1 text-xs font-semibold text-[var(--semantic-profit)]">
                    CW {formatAssetPrice(selectedProduct.callWall, selectedProduct.spotPrice)}{" "}
                    <span className="text-[10px] font-normal text-[var(--ink-muted)]">
                      ({formatOiCompact(selectedProduct.callWallOi)})
                    </span>
                  </div>
                  <div className="font-mono-num mt-0.5 text-xs font-semibold text-[var(--semantic-loss)]">
                    PW {formatAssetPrice(selectedProduct.putWall, selectedProduct.spotPrice)}{" "}
                    <span className="text-[10px] font-normal text-[var(--ink-muted)]">
                      ({formatOiCompact(selectedProduct.putWallOi)})
                    </span>
                  </div>
                </div>

                <div className="rounded-[5px] border border-border bg-secondary/45 p-2.5">
                  <div className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                    Net <GlossaryTerm termKey="dealer_gex_zero_gamma" label="GEX" /> ($ / 1%)
                  </div>
                  <div
                    className="font-mono-num mt-1 text-base font-semibold"
                    style={{
                      color:
                        selectedProduct.netGexUsd1Pct === null
                          ? "var(--ink-muted)"
                          : selectedProduct.netGexUsd1Pct > 0
                            ? "var(--semantic-profit)"
                            : selectedProduct.netGexUsd1Pct < 0
                              ? "var(--semantic-loss)"
                              : "var(--ink-secondary)"
                    }}
                  >
                    {formatCompactUsdSigned(selectedProduct.netGexUsd1Pct)}
                  </div>
                  <div className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-muted)]">
                    P/C OI:{" "}
                    {selectedProduct.putCallOiRatio !== null
                      ? selectedProduct.putCallOiRatio.toFixed(2)
                      : "-"}
                  </div>
                </div>

                <div className="rounded-[5px] border border-border bg-secondary/45 p-2.5">
                  <div className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
                    <GlossaryTerm termKey="vanna_charm_greeks" label="Vanna & Charm" />
                  </div>
                  <div className="font-mono-num mt-1 text-xs font-semibold text-foreground">
                    Vanna: {formatCompactUsdSigned(selectedProduct.netVannaUsd1Vol)}
                    <span className="text-[9px] font-normal text-[var(--ink-muted)]"> /+1v</span>
                  </div>
                  <div className="font-mono-num mt-0.5 text-xs font-semibold text-foreground">
                    Charm: {formatCompactUsdSigned(selectedProduct.netCharmUsd1Day)}
                    <span className="text-[9px] font-normal text-[var(--ink-muted)]"> /d</span>
                  </div>
                  <div className="font-mono-num mt-0.5 flex items-center gap-1 text-[9px] text-[var(--ink-muted)]">
                    <Info size={10} />
                    <span>dΔ/dt</span>
                  </div>
                </div>
              </div>

              {selectedProduct.signFreeLevels && (
                <QuantGexSignFreeStrip
                  signFree={selectedProduct.signFreeLevels}
                  spotPrice={selectedProduct.spotPrice}
                  isId={isId}
                />
              )}

              <QuantGexProfileChart product={selectedProduct} theme={theme} isId={isId} />
            </div>
          )}

          <DeribitSurfaceStrip
            items={deribitItems}
            isId={isId}
            onOpenAssetDeepDive={openAssetDeepDive}
          />
        </div>
      </FunnelPanel>

      <QuantCharmVannaTimelineCard />

      <QuantCtaRvTables
        cta={query.data.cta}
        executionLadder={query.data.executionLadder}
        rvMatrix={query.data.rvMatrix}
        assets={asRec(gexCtaRoot?.assets)}
        asOfUtc={asOfDisplay}
        isId={isId}
        activeSymbol={activeSymbol}
        defaultTab={defaultTableTab}
        onOpenAssetDeepDive={handleOpenAssetDeepDive}
        openGlossary={openGlossary}
      />
    </div>
  )
}
