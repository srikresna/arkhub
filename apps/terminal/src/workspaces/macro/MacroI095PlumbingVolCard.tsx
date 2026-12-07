import { ArrowRight } from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import type { I095VolPlumbingBundle } from "@/lib/api"
import {
  cboeVolStressTone,
  formatMmfBillions,
  formatOfrRepoSub,
  formatOfrRepoValue,
  formatUsdBillions,
  isFiniteNum as isNum
} from "@/lib/i096Format"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"

export type MacroI095PlumbingFocus = "vol" | "fiscal" | "plumbing" | "credit" | "inflation"

interface MacroI095PlumbingVolCardProps {
  readonly isId: boolean
  readonly deepBundles: Record<string, unknown> | null | undefined
  readonly asOfUtc?: string | null
  readonly focus: MacroI095PlumbingFocus
  readonly hideDeskLink?: boolean
}

function fmt(v: number | null | undefined, digits = 2, suffix = ""): string {
  return isNum(v) ? `${v.toFixed(digits)}${suffix}` : "—"
}

function fmtSigned(v: number | null | undefined, digits = 2, suffix = ""): string {
  return isNum(v) ? `${v > 0 ? "+" : ""}${v.toFixed(digits)}${suffix}` : "—"
}

function fmtUsdBFromM(v: number | null | undefined): string {
  return isNum(v) ? formatUsdBillions(v / 1000, 1) : "—"
}

function fmtSignedUsdB(v: number | null | undefined): string {
  if (!isNum(v)) return "—"
  const prefix = v > 0 ? "+" : v < 0 ? "-" : ""
  return `${prefix}$${Math.abs(v).toLocaleString("en-US", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  })}B`
}

function fsiTone(v: number | null | undefined): "profit" | "loss" | "warn" | "neutral" {
  if (!isNum(v) || v === 0) return "neutral"
  if (v >= 1.5) return "loss"
  if (v > 0) return "warn"
  return "profit"
}

function SeriesTile({
  label,
  value,
  sub,
  seriesId,
  tone,
  onOpen
}: {
  readonly label: string
  readonly value: string
  readonly sub?: string | null
  readonly seriesId?: string
  readonly tone?: "profit" | "loss" | "warn" | "neutral"
  readonly onOpen: (sid: string) => void
}) {
  const color =
    tone === "profit"
      ? "var(--semantic-profit)"
      : tone === "loss"
        ? "var(--semantic-loss)"
        : tone === "warn"
          ? "var(--semantic-warn)"
          : "var(--ink-primary)"
  return (
    <button
      type="button"
      onClick={() => {
        if (seriesId) onOpen(seriesId)
      }}
      disabled={!seriesId}
      className="cursor-pointer rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2.5 text-left text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-phi)] hover:bg-card disabled:cursor-default disabled:hover:border-[var(--border-subtle)] disabled:hover:bg-[var(--bg-subtle)]"
    >
      <div className="truncate font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
        {label}
      </div>
      <div className="font-mono-num mt-1 text-base font-semibold" style={{ color }}>
        {value}
      </div>
      <div className="font-mono-num mt-0.5 truncate text-[9px] text-[var(--ink-muted)]">
        {sub ?? seriesId ?? "—"}
      </div>
    </button>
  )
}

const META_BY_FOCUS: Readonly<
  Record<
    MacroI095PlumbingFocus,
    {
      readonly titleId: string
      readonly titleEn: string
      readonly glossary: string
      readonly guideId: string
      readonly guideEn: string
    }
  >
> = {
  vol: {
    titleId: "CBOE Vol-of-Vol (VVIX), Korelasi Tersirat (COR1M/3M) & Volatilitas Mikro",
    titleEn: "CBOE Vol-of-Vol (VVIX), Implied Correlation (COR1M/3M) & Tail Vol",
    glossary: "vvix_cor_vol",
    guideId:
      "VVIX mengukur volatilitas dari VIX; COR1M/COR3M mengukur ekspektasi korelasi serentak S&P 500 saat panic selling; RVX & VIX1D menangkap tekanan small-cap dan intraday.",
    guideEn:
      "VVIX tracks volatility of VIX; COR1M/COR3M track implied S&P 500 correlation spikes during selloffs; RVX and VIX1D capture small-cap and 1-day stress."
  },
  fiscal: {
    titleId: "Fiskal MTS, Alokasi Lelang Treasury, Kapasitas Primary Dealer & OFR Repo/MMF",
    titleEn: "Fiscal MTS, Treasury Auction Allotments, Primary Dealer Capacity & OFR Repo/MMF",
    glossary: "fiscal_mts_allotments",
    guideId:
      "Menggabungkan defisit bulanan MTS, porsi Indirect/Direct/Dealer lelang 10Y/30Y, neraca & gagal serah Primary Dealer NY Fed, serta trio repo & MMF OFR STFM.",
    guideEn:
      "Combines Monthly Treasury Statement cash balances, 10Y/30Y auction investor-class allotments, NY Fed Primary Dealer capacity and fails, plus OFR STFM repo trio and MMF holdings."
  },
  plumbing: {
    titleId: "OFR STFM Trio Repo, Dana Pasar Uang (MMF) & Pembiayaan Primary Dealer",
    titleEn: "OFR STFM Repo Trio, Money Market Funds (MMF) & Primary Dealer Financing",
    glossary: "ofr_stfm_fsi",
    guideId:
      "Membandingkan DVP, GCF, dan Tri-Party repo beserta eksposur repo FICC pada MMF serta settlement fails Primary Dealer untuk mendeteksi kelangkaan kolateral UST.",
    guideEn:
      "Compares DVP, GCF, and Tri-Party repo rates alongside MMF FICC repo exposure and Primary Dealer settlement fails to surface collateral scarcity early."
  },
  credit: {
    titleId: "Spread Kredit 30Y (DBAA−DAAA), OFR Financial Stress Index (5 Kategori) & JOLTS",
    titleEn: "30Y Credit Spread (DBAA−DAAA), OFR Financial Stress Index (5 Categories) & JOLTS",
    glossary: "ofr_stfm_fsi",
    guideId:
      "Spread Moody's Baa−Aaa melacak siklus kredit 30 tahun; OFR FSI memecah stres harian menjadi Total, US, dan 5 kategori (Credit, Equity, Safe Assets, Funding, Volatility); JOLTS melacak pendinginan pasar kerja.",
    guideEn:
      "Moody's Baa−Aaa tracks full-cycle corporate credit; OFR FSI decomposes daily stress across Total, US, and 5 categories (Credit, Equity, Safe Assets, Funding, Volatility); JOLTS tracks labor cooling."
  },
  inflation: {
    titleId: "Cleveland Fed Inflation Nowcast 4-Arah (CPI, Core CPI, PCE & Core PCE MoM)",
    titleEn: "Cleveland Fed 4-Way Inflation Nowcast (CPI, Core CPI, PCE & Core PCE MoM)",
    glossary: "pillar_c",
    guideId:
      "Estimasi harian inflasi bulanan (MoM %) dari Federal Reserve Bank of Cleveland sebagai pelacak dini kejutan CPI dan Core PCE sebelum jadwal rilis resmi.",
    guideEn:
      "Daily monthly-rate (MoM %) nowcasts from the Federal Reserve Bank of Cleveland providing an early read on headline and core CPI/PCE surprises ahead of official releases."
  }
}

export function MacroI095PlumbingVolCard({
  isId,
  deepBundles,
  asOfUtc,
  focus,
  hideDeskLink = false
}: MacroI095PlumbingVolCardProps) {
  const { openSeriesProvenance, setPage } = useTerminal()
  const data = (deepBundles?.i095_vol_plumbing ?? null) as I095VolPlumbingBundle | null
  const cboeVol = data?.cboe_vol ?? []
  const ofrRepo = data?.ofr_repo ?? []
  const ofrMmf = data?.ofr_mmf ?? []
  const ofrFsi = data?.ofr_fsi ?? null
  const pd = data?.primary_dealer ?? null
  const mts = data?.fiscal_mts ?? null
  const allotments = data?.auction_allotments ?? []
  const nowcast = data?.cleveland_nowcast ?? null
  const fred = data?.fred_credit_labor ?? null
  const spec = META_BY_FOCUS[focus]
  const rootDate = (data?.as_of ?? asOfUtc ?? "—").slice(0, 10)

  const hasContent =
    (focus === "vol" && (cboeVol.length > 0 || isNum(ofrFsi?.volatility))) ||
    (focus === "fiscal" && (Boolean(mts) || allotments.length > 0 || Boolean(pd) || ofrRepo.length > 0 || ofrMmf.length > 0)) ||
    (focus === "plumbing" && (ofrRepo.length > 0 || ofrMmf.length > 0 || Boolean(pd))) ||
    (focus === "credit" && (Boolean(fred) || Boolean(ofrFsi))) ||
    (focus === "inflation" && Boolean(nowcast))

  return (
    <FunnelPanel
      title={isId ? spec.titleId : spec.titleEn}
      stage="LOCAL"
      glossaryKey={spec.glossary}
      asOfUtc={data?.as_of ?? asOfUtc}
      beginnerSummary={isId ? spec.guideId : spec.guideEn}
      headerRight={
        !hideDeskLink && focus !== "inflation" ? (
          <button
            type="button"
            onClick={() =>
              setPage(focus === "vol" || focus === "credit" ? "quant_matrix" : "desk_plumbing")
            }
            className="font-mono-num inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-[4px] border border-[var(--accent-phi)]/45 bg-[var(--accent-phi-soft)]/35 px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-phi)] transition-colors hover:border-[var(--accent-phi)] sm:min-h-6"
          >
            <span>
              {focus === "vol" || focus === "credit"
                ? isId
                  ? "Buka Matriks Risiko Sistemik"
                  : "Open Systemic Risk Matrix"
                : isId
                  ? "Buka Desk Plumbing"
                  : "Open Treasury Plumbing Desk"}
            </span>
            <ArrowRight size={10} />
          </button>
        ) : undefined
      }
    >
      {!hasContent ? (
        <div className="hairline-subtle flex h-28 items-center justify-center text-xs text-[var(--ink-muted)]">
          {isId ? "Menunggu sinkronisasi snapshot institusional untuk blok ini." : "Awaiting institutional snapshot synchronization for this module."}
        </div>
      ) : (
        <div className="space-y-4 text-xs">
          {focus === "vol" && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {cboeVol.map((item) => (
                <SeriesTile
                  key={item.series_id}
                  label={item.symbol}
                  value={fmt(item.value, 2)}
                  sub={`Δ5D ${fmtSigned(item.delta_5d, 2)} · ${(item.ts ?? "—").slice(0, 10)}`}
                  seriesId={item.series_id}
                  tone={cboeVolStressTone(item.symbol, item.value, item.delta_5d)}
                  onOpen={openSeriesProvenance}
                />
              ))}
              {isNum(ofrFsi?.volatility) && (
                <SeriesTile
                  label="OFR FSI Vol"
                  value={fmtSigned(ofrFsi?.volatility, 2)}
                  sub={`OFR FSI · ${(ofrFsi?.as_of ?? "—").slice(0, 10)}`}
                  seriesId="OFR:FSI_VOLATILITY"
                  tone={fsiTone(ofrFsi?.volatility)}
                  onOpen={openSeriesProvenance}
                />
              )}
            </div>
          )}

          {focus === "fiscal" && mts && (
            <div className="space-y-1.5">
              <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                Monthly Treasury Statement (MTS · $B)
              </div>
              <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                <SeriesTile label={isId ? "Penerimaan (Receipts)" : "Monthly Receipts"} value={formatUsdBillions(mts.receipts_b, 1)} sub={(mts.as_of ?? rootDate).slice(0, 10)} seriesId="FISCAL:MTS_RECEIPTS_M" onOpen={openSeriesProvenance} />
                <SeriesTile label={isId ? "Belanja (Outlays)" : "Monthly Outlays"} value={formatUsdBillions(mts.outlays_b, 1)} sub={(mts.as_of ?? rootDate).slice(0, 10)} seriesId="FISCAL:MTS_OUTLAYS_M" onOpen={openSeriesProvenance} />
                <SeriesTile label={isId ? "Saldo Bulanan" : "Monthly Balance"} value={fmtSignedUsdB(mts.balance_b)} sub={`FISCAL:MTS_BALANCE_M · ${(mts.as_of ?? rootDate).slice(0, 10)}`} seriesId="FISCAL:MTS_BALANCE_M" tone={isNum(mts.balance_b) && mts.balance_b !== 0 ? (mts.balance_b < 0 ? "loss" : "profit") : "neutral"} onOpen={openSeriesProvenance} />
                <SeriesTile label={isId ? "Saldo FYTD" : "FYTD Fiscal Balance"} value={fmtSignedUsdB(mts.fytd_balance_b)} sub={`FISCAL:MTS_BALANCE_FYTD · ${(mts.as_of ?? rootDate).slice(0, 10)}`} seriesId="FISCAL:MTS_BALANCE_FYTD" tone={isNum(mts.fytd_balance_b) && mts.fytd_balance_b !== 0 ? (mts.fytd_balance_b < 0 ? "warn" : "profit") : "neutral"} onOpen={openSeriesProvenance} />
              </div>
            </div>
          )}

          {focus === "fiscal" && allotments.length > 0 && (
            <div className="space-y-1.5">
              <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                {isId ? "Alokasi Investor Lelang Treasury (Indirect / Direct / Dealer)" : "Treasury Auction Investor Class Allotments (Indirect / Direct / Dealer)"}
              </div>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {allotments.map((a) => {
                  const tenorKey = a.tenor.toUpperCase()
                  const hasDealer = isNum(a.dealer_pct)
                  const dealerHigh = hasDealer && a.dealer_pct >= 18
                  return (
                    <div key={a.tenor} className="rounded-[4px] border border-border bg-secondary/70 p-2.5">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="font-mono-num font-semibold text-foreground">UST {tenorKey} {isId ? "Lelang" : "Auction"}</span>
                        <div className="flex items-center gap-1.5">
                          <Badge variant={!hasDealer ? "outline" : dealerHigh ? "loss" : "profit"}>
                            {!hasDealer ? "—" : dealerHigh ? (isId ? "Penyerapan Dealer" : "Dealer Absorption") : (isId ? "Permintaan Solid" : "Healthy Demand")}
                          </Badge>
                          <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">{(a.ts ?? "—").slice(0, 10)}</span>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <SeriesTile label="Indirect (Foreign)" value={fmt(a.indirect_pct, 1, "%")} sub={(a.ts ?? rootDate).slice(0, 10)} seriesId={`FISCAL:AUCTION_${tenorKey}_INDIRECT_PCT`} tone={isNum(a.indirect_pct) && a.indirect_pct >= 60 ? "profit" : "neutral"} onOpen={openSeriesProvenance} />
                        <SeriesTile label="Direct (Domestic)" value={fmt(a.direct_pct, 1, "%")} sub={(a.ts ?? rootDate).slice(0, 10)} seriesId={`FISCAL:AUCTION_${tenorKey}_DIRECT_PCT`} onOpen={openSeriesProvenance} />
                        <SeriesTile label="Primary Dealer" value={fmt(a.dealer_pct, 1, "%")} sub={(a.ts ?? rootDate).slice(0, 10)} seriesId={`FISCAL:AUCTION_${tenorKey}_DEALER_PCT`} tone={dealerHigh ? "loss" : "neutral"} onOpen={openSeriesProvenance} />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {(focus === "fiscal" || focus === "plumbing") && pd && (
            <div className="space-y-1.5">
              <div className="font-mono-num flex items-center justify-between text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                <span>{isId ? "Kapasitas Neraca Primary Dealer NY Fed & Gagal Serah (UST · $B)" : "NY Fed Primary Dealer UST Capacity & Settlement Fails ($B)"}</span>
                <span>{(pd.as_of ?? "—").slice(0, 10)}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <SeriesTile label={isId ? "Total Posisi UST" : "UST Net Inventory"} value={fmtUsdBFromM(pd.ust_total_m)} sub={`PD:UST_TOTAL_M · ${(pd.as_of ?? rootDate).slice(0, 10)}`} seriesId="PD:UST_TOTAL_M" onOpen={openSeriesProvenance} />
                <SeriesTile label="UST Bills" value={fmtUsdBFromM(pd.ust_bills_m)} sub={`PD:UST_BILLS_M · ${(pd.as_of ?? rootDate).slice(0, 10)}`} seriesId="PD:UST_BILLS_M" onOpen={openSeriesProvenance} />
                <SeriesTile label="UST Coupons" value={fmtUsdBFromM(pd.ust_coupons_m)} sub={`PD:UST_COUPONS_M · ${(pd.as_of ?? rootDate).slice(0, 10)}`} seriesId="PD:UST_COUPONS_M" tone={isNum(pd.ust_coupons_m) && pd.ust_coupons_m > 250_000 ? "warn" : "neutral"} onOpen={openSeriesProvenance} />
                <SeriesTile label="TIPS Inventory" value={fmtUsdBFromM(pd.tips_total_m)} sub={`PD:UST_TIPS_M · ${(pd.as_of ?? rootDate).slice(0, 10)}`} seriesId="PD:UST_TIPS_M" onOpen={openSeriesProvenance} />
                <SeriesTile label="UST FRNs" value={fmtUsdBFromM(pd.ust_frns_m)} sub={`PD:UST_FRNS_M · ${(pd.as_of ?? rootDate).slice(0, 10)}`} seriesId="PD:UST_FRNS_M" onOpen={openSeriesProvenance} />
                <SeriesTile label="UST Repo / Rev Repo" value={fmtUsdBFromM(pd.ust_repo_m)} sub={`RevRepo ${fmtUsdBFromM(pd.ust_rev_repo_m)} · ${(pd.as_of ?? rootDate).slice(0, 10)}`} seriesId="PD:UST_REPO_M" onOpen={openSeriesProvenance} />
                <SeriesTile label={isId ? "Gagal Kirim (Deliver)" : "Fails to Deliver"} value={fmtUsdBFromM(pd.fails_deliver_m)} sub={`PD:FAILS_DELIVER_M · ${(pd.as_of ?? rootDate).slice(0, 10)}`} seriesId="PD:FAILS_DELIVER_M" tone={isNum(pd.fails_deliver_m) && pd.fails_deliver_m > 150_000 ? "loss" : "neutral"} onOpen={openSeriesProvenance} />
                <SeriesTile label={isId ? "Gagal Terima (Receive)" : "Fails to Receive"} value={fmtUsdBFromM(pd.fails_receive_m)} sub={`PD:FAILS_RECEIVE_M · ${(pd.as_of ?? rootDate).slice(0, 10)}`} seriesId="PD:FAILS_RECEIVE_M" tone={isNum(pd.fails_receive_m) && pd.fails_receive_m > 150_000 ? "loss" : "neutral"} onOpen={openSeriesProvenance} />
              </div>
            </div>
          )}

          {(focus === "fiscal" || focus === "plumbing") && (ofrRepo.length > 0 || ofrMmf.length > 0) && (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {ofrRepo.length > 0 && (
                <div className="space-y-1.5">
                  <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                    {isId ? "OFR STFM Trio Repo (DVP / GCF / Tri-Party)" : "OFR STFM Repo Trio (DVP / GCF / Tri-Party)"}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {ofrRepo.map((r) => (
                      <SeriesTile
                        key={r.series_id}
                        label={r.label}
                        value={formatOfrRepoValue(r.rate_or_val, r.unit)}
                        sub={formatOfrRepoSub(r.rate_or_val, r.unit, r.ts)}
                        seriesId={r.series_id}
                        onOpen={openSeriesProvenance}
                      />
                    ))}
                  </div>
                </div>
              )}
              {ofrMmf.length > 0 && (
                <div className="space-y-1.5">
                  <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                    {isId ? "OFR Dana Pasar Uang (MMF · $B)" : "OFR Money Market Fund Holdings ($B)"}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {ofrMmf.map((m) => (
                      <SeriesTile
                        key={m.series_id}
                        label={m.label}
                        value={formatMmfBillions(m.value_usd_b)}
                        sub={(m.ts ?? "—").slice(0, 10)}
                        seriesId={m.series_id}
                        onOpen={openSeriesProvenance}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {focus === "credit" && (
            <div className="space-y-4">
              {fred && (
                <div className="space-y-1.5">
                  <div className="font-mono-num text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                    {isId ? "Kredit 30Y (Moody's Baa−Aaa), Stres Fed & Dinamika JOLTS" : "30Y Credit (Moody's Baa−Aaa), Fed Plumbing & JOLTS Turnover"}
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                    <SeriesTile label="Baa − Aaa Spread" value={isNum(fred.baa_aaa_spread) ? `${(fred.baa_aaa_spread * 100).toFixed(0)} bp` : "—"} sub={`Baa ${fmt(fred.dbaa, 2, "%")} · Aaa ${fmt(fred.daaa, 2, "%")} · ${rootDate}`} seriesId="FRED:DBAA" tone={!isNum(fred.baa_aaa_spread) || fred.baa_aaa_spread === 0 ? "neutral" : fred.baa_aaa_spread >= 1.2 ? "loss" : "profit"} onOpen={openSeriesProvenance} />
                    <SeriesTile label="St. Louis FSI4" value={fmtSigned(fred.stlfsi4, 2)} sub={`FRED:STLFSI4 · ${rootDate}`} seriesId="FRED:STLFSI4" tone={fsiTone(fred.stlfsi4)} onOpen={openSeriesProvenance} />
                    <SeriesTile label="JOLTS Quits / Hires" value={`${fmt(fred.jtsqur, 1, "%")} / ${fmt(fred.jtshir, 1, "%")}`} sub={`Layoffs ${fmt(fred.jtsldr, 1, "%")} · ${rootDate}`} seriesId="FRED:JTSQUR" onOpen={openSeriesProvenance} />
                    <SeriesTile label="ECI Wages" value={fmt(fred.eciwag, 1, " idx")} sub={`FRED:ECIWAG · ${rootDate}`} seriesId="FRED:ECIWAG" onOpen={openSeriesProvenance} />
                    <SeriesTile label="Fed Repo / Loans" value={formatUsdBillions(fred.wlrral_b, 1)} sub={`Loans ${formatUsdBillions(fred.wlcflpcl_b, 1)} · ${rootDate}`} seriesId="FRED:WLRRAL" onOpen={openSeriesProvenance} />
                  </div>
                </div>
              )}

              {ofrFsi && (
                <div className="space-y-1.5">
                  <div className="font-mono-num flex items-center justify-between text-[10px] font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
                    <span>{isId ? "OFR Financial Stress Index (5 Kategori: Total + US + 5 Sub-Indeks)" : "OFR Financial Stress Index (5 Categories: Total + US + 5 Sub-Indices)"}</span>
                    <span>{(ofrFsi.as_of ?? "—").slice(0, 10)}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                    {(
                      [
                        { label: "Total FSI", val: ofrFsi.total, sid: "OFR:FSI_TOTAL" },
                        { label: "US FSI", val: ofrFsi.us, sid: "OFR:FSI_US" },
                        { label: "Credit", val: ofrFsi.credit, sid: "OFR:FSI_CREDIT" },
                        { label: "Equity", val: ofrFsi.equity, sid: "OFR:FSI_EQUITY" },
                        { label: "Safe Assets", val: ofrFsi.safe_assets, sid: "OFR:FSI_SAFE_ASSETS" },
                        { label: "Funding", val: ofrFsi.funding, sid: "OFR:FSI_FUNDING" },
                        { label: "Volatility", val: ofrFsi.volatility, sid: "OFR:FSI_VOLATILITY" }
                      ] as const
                    ).map((c) => (
                      <SeriesTile key={c.sid} label={c.label} value={fmtSigned(c.val, 2)} sub={(ofrFsi.as_of ?? rootDate).slice(0, 10)} seriesId={c.sid} tone={fsiTone(c.val)} onOpen={openSeriesProvenance} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {focus === "inflation" && nowcast && (
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
              {(
                [
                  { label: "CPI MoM Nowcast", val: nowcast.cpi_mom, sid: "CLEVE:NOWCAST", ts: nowcast.cpi_ts ?? nowcast.as_of },
                  { label: "Core CPI MoM", val: nowcast.core_cpi_mom, sid: "CLEVE:NOW_CORE_CPI_MOM", ts: nowcast.as_of },
                  { label: "PCE MoM Nowcast", val: nowcast.pce_mom, sid: "CLEVE:NOW_PCE_MOM", ts: nowcast.as_of },
                  { label: "Core PCE MoM", val: nowcast.core_pce_mom, sid: "CLEVE:NOW_CORE_PCE_MOM", ts: nowcast.as_of }
                ] as const
              ).map((item) => (
                <SeriesTile
                  key={item.sid}
                  label={item.label}
                  value={fmtSigned(item.val, 2, "%")}
                  sub={`Cleveland Fed · ${(item.ts ?? "—").slice(0, 10)}`}
                  seriesId={item.sid}
                  tone={isNum(item.val) ? (item.val >= 0.3 ? "loss" : item.val <= 0.2 ? "profit" : "warn") : "neutral"}
                  onOpen={openSeriesProvenance}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </FunnelPanel>
  )
}
