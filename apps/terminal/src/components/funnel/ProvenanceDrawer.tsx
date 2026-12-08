import { useEffect, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { GitBranch, ArrowRight, ArrowSquareOut, Info, BookOpen, Copy, Check, FileCsv, X } from "@phosphor-icons/react"
import { Dialog as SheetPrimitive } from "radix-ui"
import { WATCH_GLOSSARY } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { downloadTextFile, rowsToCsv } from "@/lib/auditReceipts"
import { formatNumber, formatSigned, formatTimestamp } from "@/lib/format"
import { buildWikiUrl } from "@/lib/navigation"
import { Sheet, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { explainRole, explainWindow, getSeriesBeginnerGuide } from "./seriesEducation"
import { CalculationReceiptView } from "./CalculationReceiptView"
import {
  parseStructuredGuideText,
  ProvenanceSeriesView,
  type StructuredGuideSection
} from "./ProvenanceSeriesView"

export { parseStructuredGuideText, type StructuredGuideSection }

const SERIES_GLOSSARY_MAP: Readonly<Record<string, string>> = {
  "FRED:DGS10": "us10y_nominal", "FRED:DFII10": "us10y_real", "FRED:DFII5": "us10y_real",
  "FRED:T10YIE": "fisher_identity", "FRED:T5YIE": "yield_curve", "FRED:T5YIFR": "yield_curve",
  "FRED:DGS2": "curve_slope", "FRED:DGS30": "yield_curve", "FRED:T10Y3M": "curve_slope",
  "TREASURY:PAR_1_5Y": "yield_curve", "TREASURY:PAR_7Y": "yield_curve", "TREASURY:PAR_20Y": "yield_curve",
  "FRED:SAHMREALTIME": "sahm_rule", "FRED:UNRATE": "sahm_rule", "FRED:WALCL": "net_liquidity",
  "FISCAL:TGA_DAILY": "net_liquidity", "FRED:RRPONTSYD": "net_liquidity", "FRED:WRESBAL": "pillar_e",
  "FRED:BAMLH0A0HYM2": "hy_credit_oas", "FRED:BAMLC0A0CM": "hy_credit_oas", "FRED:BAMLH0A3HYC": "hy_credit_oas",
  "FRED:BAMLH0A1HYBB": "hy_credit_oas", "FRED:WEI": "pillar_d", "FRED:STLENI": "pillar_d",
  "FRED:BACTSAMFRBDAL": "pillar_d", "FRED:DGS1MO": "yield_curve", "FRED:DGS3MO": "yield_curve",
  "FRED:DGS6MO": "yield_curve", "FRED:DGS1": "yield_curve", "GLOBAL:BIS_CN_PRIVATE_CREDIT_XDC": "biggs_credit_impulse",
  "EODHD:CMDI": "cmdi_distress", "EODHD:CMDI_IG": "cmdi_distress", "EODHD:CMDI_HY": "cmdi_distress",
  "NYFED:ACMTP01": "acm_term_premium", "NYFED:ACMTP02": "acm_term_premium", "NYFED:ACMTP05": "acm_term_premium",
  "NYFED:ACMTP10": "acm_term_premium", "FRED:THREEFYTP10": "acm_term_premium", "NYFED:HLW_RSTAR": "r_star",
  "NYFED:LW_RSTAR": "r_star", "FRED:ANFCI": "pillar_f", "FRED:CFNAIMA3": "pillar_d",
  "FRED:PCEPILFE": "pillar_c", "NYFED:MCT": "pillar_c", "FRED:DALLAS_TRIM_12M": "pillar_c",
  "OFR:REPO_DVP_RATE": "ofr_dvp_repo", "ECB:EXCESS_LIQ": "g4_global_liquidity", "ECB:BTP_10Y": "btp_bund_spread",
  "ECB:BUND_10Y": "btp_bund_spread", "GLOBAL:SONIA": "global_sovereign_yields", "GLOBAL:REAL_10Y_UK": "global_sovereign_yields",
  "SNB:SIGHT_DEPOSITS_TOTAL": "snb_sight_deposits"
}

function resolveEiaGlossaryKey(): string {
  const g = WATCH_GLOSSARY as Readonly<Record<string, unknown>>
  return g.eia_weekly_inventory ? "eia_weekly_inventory" : "cme_rnsk_basis_momentum"
}

const SERIES_PREFIX_GLOSSARY_MAP: readonly (readonly [string, string])[] = [
  ["OFR:", "ofr_stfm_fsi"], ["CBOE:", "vvix_cor_vol"], ["PD:", "primary_dealer_capacity"],
  ["FISCAL:AUCTION_", "fiscal_mts_allotments"], ["FISCAL:MTS_", "fiscal_mts_allotments"],
  ["ECB:EWT_", "inflation_pipeline"], ["ECB:", "global_sovereign_yields"], ["CFETS:", "fx_xccy_cip_basis"],
  ["ICI:", "ici_weekly_flows"], ["ZILLOW:", "inflation_pipeline"], ["RICHMOND:", "pillar_d"],
  ["KCFED:", "pillar_d"], ["RBA:ICP_", "fx_terms_of_trade_icp_bcpi"], ["RBA:", "g7_cb_pricing_matrix"],
  ["BOC:BCPI_", "fx_terms_of_trade_icp_bcpi"], ["BOC:", "g7_cb_pricing_matrix"],
  ["RBNZ:COMMODITY_TOT_", "fx_terms_of_trade_icp_bcpi"], ["RBNZ:", "g7_cb_pricing_matrix"],
  ["FXG8:", "nelson_siegel_fx_curve"], ["SNB:", "g7_cb_pricing_matrix"], ["CBWATCH:", "g7_cb_pricing_matrix"],
  ["CAL_CN:", "biggs_credit_impulse"], ["CAL_JP:", "inflation_pipeline"], ["ESI:", "relative_esi_spread"],
  ["EODHD:SOV_CDS_", "cftc_cds_aggregates"], ["EODHD:SOV_RISK_PREM_", "global_sovereign_yields"],
  ["EODHD:GBOND_", "global_sovereign_yields"], ["MOF_BOJ:TANKAN_", "boj_tankan_di"],
  ["MOF_BOJ:", "mof_jp_weekly_flows"], ["TIC:", "tic_capital_flows"], ["GLOBAL:BIS_CN_", "china_credit_impulse"],
  ["GLOBAL:BIS_", "bis_credit_gap"], ["GLOBAL:OIS_", "fx_xccy_cip_basis"], ["GLOBAL:JSDA_", "fx_xccy_cip_basis"],
  ["GLOBAL:YIELD_", "global_sovereign_yields"], ["IMF:", "imf_cofer_irfcl"], ["DERIBIT:", "deribit_dvol_skew"],
  ["STABLE:", "stablecoin_onchain_mvrv"], ["ONCHAIN:BTC_PUELL", "puell_hash_ribbons"],
  ["ONCHAIN:BTC_EX_SUPPLY", "puell_hash_ribbons"], ["ONCHAIN:", "stablecoin_onchain_mvrv"],
  ["CRYPTO_FUND:", "puell_hash_ribbons"], ["HL:", "crypto_deriv"], ["COMEX:", "comex_registered_eligible"],
  ["COMMOD_ALT:COMEX_", "comex_registered_eligible"], ["COMMOD_ALT:", "cme_rnsk_basis_momentum"],
  ["EQUITY_ALT:SHILLER_", "shiller_ecy"], ["EQUITY_ALT:FINRA_SHORT_", "finra_short"],
  ["EQUITY_ALT:FINRA_MARGIN_", "equity_breadth"], ["EQUITY_ALT:", "corporate_macro_cycle"],
  ["DIY:DIX_", "constituent_dix"], ["DIY:BUYBACK_BLACKOUT_", "buyback_blackout"],
  ["DIY:CN_CREDIT_IMPULSE_", "biggs_credit_impulse"], ["DIY:OECD_CLI_DIFFUSION_", "china_credit_impulse"],
  ["DIY:HY_CCC_BB_", "hy_credit_oas"], ["DIY:REGIONAL_FED_MFG_", "pillar_d"],
  ["DIY:CNY_FIX_", "fx_xccy_cip_basis"], ["DIY:CNH_CNY_", "fx_xccy_cip_basis"], ["DIY:CME_", "deribit_dvol_skew"],
  ["DIY:GSR", "copper_gold_ratio"], ["DIY:", "cme_rnsk_basis_momentum"], ["ONS:UK_CPI_", "inflation_pipeline"],
  ["ONS:UK_AWE_", "inflation_pipeline"], ["ONS:", "global_sovereign_yields"], ["OECD:", "china_credit_impulse"],
  ["CME:", "cme_rnsk_basis_momentum"], ["XCCY:", "fx_xccy_cip_basis"], ["COT:", "cot_leveraged_funds"]
]

export function resolveSeriesGlossaryKey(seriesId: string): string | null {
  const exact = SERIES_GLOSSARY_MAP[seriesId]
  if (exact) return exact
  if (seriesId.startsWith("EIA:")) return resolveEiaGlossaryKey()
  for (const [prefix, key] of SERIES_PREFIX_GLOSSARY_MAP) {
    if (seriesId.startsWith(prefix)) return key
  }
  return null
}

interface PillarPart {
  readonly series_id: string
  readonly role: string
  readonly sign: number
  readonly weight: number | null
  readonly z: number | null
  readonly window: number | null
  readonly n_obs: number | null
  readonly ts: string | null
}

interface LineageNode {
  readonly id?: string
  readonly kind?: string
  readonly level?: number
  readonly label_en?: string
  readonly label_id?: string
  readonly value?: number | null
  readonly unit?: string | null
  readonly state?: string | null
  readonly ts?: string | null
  readonly release_ts?: string | null
  readonly vintage?: string | null
  readonly source?: string | null
  readonly fetched_at?: string | null
  readonly attrs?: {
    readonly inputs_json?: {
      readonly label?: string
      readonly lineage?: {
        readonly z_formula?: string
        readonly parts_detail?: readonly PillarPart[]
      }
    }
    readonly freq?: string
    readonly block?: string
    readonly status?: string
    readonly rows?: number
    readonly duration_ms?: number
    readonly target?: string
    readonly fetcher?: string
    readonly error?: string | null
  }
}

interface GapItem {
  readonly code: string
  readonly severity?: string
  readonly message_id?: string
  readonly message_en?: string
  readonly detail?: string
}

const DRAWER_CLOSE_BTN_CLASS =
  "absolute top-3.5 right-3.5 inline-flex size-9 cursor-pointer items-center justify-center rounded-[4px] border border-border bg-secondary text-[var(--ink-secondary)] transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/70 disabled:pointer-events-none disabled:opacity-40 sm:size-7"

function LayerBeginnerBox({
  badge, title, text, glossaryKey, onOpenGlossary
}: {
  readonly badge: string; readonly title: string; readonly text: string
  readonly glossaryKey?: string; readonly onOpenGlossary?: (key: string) => void
}) {
  return (
    <div className="flex items-start gap-2 rounded-[4px] px-2.5 py-2 text-[11px] leading-relaxed" style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-subtle)" }}>
      <Info size={13} className="mt-0.5 shrink-0" style={{ color: "var(--accent-phi)" }} />
      <div className="min-w-0">
        {glossaryKey && onOpenGlossary ? (
          <button type="button" onClick={() => onOpenGlossary(glossaryKey)} className="font-mono-num mr-1.5 cursor-pointer rounded-[3px] border border-[var(--accent-phi)]/40 bg-[var(--accent-phi-soft)] px-1.5 py-0.2 font-semibold transition-opacity hover:opacity-85" style={{ color: "var(--accent-phi)" }}>
            {badge}
          </button>
        ) : (
          <span className="font-mono-num mr-1.5 rounded-[3px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.2 font-semibold" style={{ color: "var(--accent-phi)" }}>
            {badge}
          </span>
        )}
        <strong style={{ color: "var(--ink-primary)" }}>{title}: </strong>
        <span style={{ color: "var(--ink-secondary)" }}>{text}</span>
      </div>
    </div>
  )
}

function DrawerNotice({ isError, message, retryLabel, onRetry }: { readonly isError?: boolean; readonly message: string; readonly retryLabel?: string; readonly onRetry?: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] px-3 py-2.5 text-xs" style={{ background: "var(--bg-subtle)", border: `1px solid ${isError ? "var(--semantic-loss)" : "var(--border-subtle)"}`, color: isError ? "var(--semantic-loss)" : "var(--ink-secondary)" }}>
      <span>{message}</span>
      {onRetry && retryLabel && (
        <button type="button" onClick={onRetry} className="font-mono-num cursor-pointer rounded-[4px] px-2.5 py-1 text-[11px] font-semibold hover:opacity-85" style={{ background: "var(--bg-surface)", border: "1px solid var(--border-strong)", color: "var(--ink-primary)" }}>
          {retryLabel}
        </button>
      )}
    </div>
  )
}

export function ProvenanceDrawer() {
  const { provenance, glossaryKey, closeProvenance, openSeriesProvenance, openGlossary, locale, timezone } = useTerminal()
  const [vintage, setVintage] = useState("realtime")
  const [copiedPillarJson, setCopiedPillarJson] = useState(false)

  const activeSeriesId = provenance?.kind === "series" ? provenance.seriesId : ""
  useEffect(() => {
    setVintage("realtime")
  }, [activeSeriesId])

  const pillarQuery = useQuery({
    queryKey: ["watch", "lineage", "pillar", provenance?.kind === "pillar" ? provenance.block : ""],
    queryFn: () => watchApi.pillarLineage(provenance?.kind === "pillar" ? provenance.block : "A"),
    enabled: provenance?.kind === "pillar"
  })

  const seriesQuery = useQuery({
    queryKey: ["watch", "series", activeSeriesId, vintage],
    queryFn: () => watchApi.seriesHistory(activeSeriesId, 360, vintage),
    enabled: provenance?.kind === "series"
  })

  const isId = locale === "id"
  const lineageEnvelope = pillarQuery.data?.lineage as { readonly nodes?: readonly LineageNode[]; readonly gaps?: readonly GapItem[] } | null | undefined
  const l1Node = lineageEnvelope?.nodes?.find((n) => n.level === 1 || n.kind === "signal")
  const l1Lineage = l1Node?.attrs?.inputs_json?.lineage
  const l3Nodes = (lineageEnvelope?.nodes ?? []).filter((n) => n.level === 3 || n.kind === "observation")
  const l4Nodes = (lineageEnvelope?.nodes ?? []).filter((n) => n.level === 4 || n.kind === "fetch")

  const linkedGlossaryKey =
    provenance?.kind === "pillar"
      ? `pillar_${provenance.block.toLowerCase()}`
      : provenance?.kind === "series"
        ? resolveSeriesGlossaryKey(provenance.seriesId)
        : null

  const handleCopyPillarJson = () => {
    const payload = {
      block: provenance?.kind === "pillar" ? provenance.block : null,
      asOf: l1Node?.ts ?? null,
      state: l1Node?.state ?? null,
      z: l1Node?.value ?? null,
      formula: l1Lineage?.z_formula ?? null,
      parts: l1Lineage?.parts_detail ?? []
    }
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(JSON.stringify(payload, null, 2)).catch(() => {})
    }
    setCopiedPillarJson(true)
    setTimeout(() => setCopiedPillarJson(false), 1600)
  }

  const handleDownloadPillarCsv = () => {
    const parts = l1Lineage?.parts_detail ?? []
    const blockName = provenance?.kind === "pillar" ? provenance.block : ""
    const csv = rowsToCsv(
      ["block", "series_id", "role", "sign", "weight", "raw_z", "window", "n_obs", "ts"],
      parts.map((p) => [blockName, p.series_id, p.role, p.sign, p.weight ?? "", p.z ?? "", p.window ?? "", p.n_obs ?? "", p.ts ?? ""])
    )
    downloadTextFile(`arkwatch-pillar-${(blockName || "pillar").toLowerCase()}-lineage.csv`, csv, "text/csv;charset=utf-8")
  }

  const blockSheetDismiss = (e: Event) => {
    if (glossaryKey) e.preventDefault()
  }

  return (
    <Sheet open={Boolean(provenance)} modal={!glossaryKey} onOpenChange={(open) => { if (!open && !glossaryKey) closeProvenance() }}>
      {provenance && (
        <SheetPrimitive.Portal>
          <SheetPrimitive.Overlay data-slot="sheet-overlay" className="fixed inset-0 z-50 bg-black/55" />
          <SheetPrimitive.Content
            data-slot="sheet-content"
            data-side="right"
            aria-labelledby="provenance-drawer-title"
            onPointerDownOutside={blockSheetDismiss}
            onInteractOutside={blockSheetDismiss}
            onEscapeKeyDown={blockSheetDismiss}
            className="floating-layer fixed inset-y-0 right-0 left-auto z-50 box-border flex h-dvh w-full max-w-[min(42rem,calc(100vw-1rem))] flex-col overflow-x-hidden overflow-y-auto border-l border-border bg-card p-4 text-card-foreground shadow-[var(--shadow-float)] outline-none sm:p-5"
            style={{
              borderRadius: 0,
              borderLeft: "1px solid var(--border-strong)",
              maxWidth: "min(672px, calc(100vw - 16px))"
            }}
          >
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 pr-10 pb-3" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
            <div className="flex min-w-0 items-center gap-2">
              <GitBranch size={18} className="shrink-0" style={{ color: "var(--accent-phi)" }} />
              <div className="min-w-0">
                <div className="font-mono-num text-[10px] uppercase tracking-wider" style={{ color: "var(--accent-phi)" }}>
                  {provenance.kind === "receipt"
                    ? isId ? "RESI PERHITUNGAN GLASS-BOX" : "GLASS-BOX CALCULATION RECEIPT"
                    : isId ? "AUDIT TRANSPARANSI DATA" : "DATA PROVENANCE AUDIT"}
                </div>
                <SheetTitle id="provenance-drawer-title" className="truncate text-base font-semibold">
                  {provenance.kind === "pillar"
                    ? isId ? `Audit Sumber Data Pilar ${provenance.block}` : `Pillar ${provenance.block} Data Lineage`
                    : provenance.kind === "receipt"
                      ? provenance.receipt.title
                      : provenance.seriesId}
                </SheetTitle>
                <SheetDescription className="sr-only">
                  {isId ? "Panel audit transparansi dan sumber data Ark-Watch." : "Ark-Watch data provenance and glass-box audit drawer."}
                </SheetDescription>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <a
                href={buildWikiUrl("/glossary/lineage_l1/", locale)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-[4px] px-2 py-1 text-[11px] font-medium hover:opacity-85"
                style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-subtle)", color: "var(--accent-phi)" }}
              >
                <span>{isId ? "Pelajari di Wiki" : "Learn Methodology"}</span>
                <ArrowSquareOut size={11} aria-hidden="true" />
              </a>
              {linkedGlossaryKey && (
                <button
                  type="button"
                  onClick={() => openGlossary(linkedGlossaryKey)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-[4px] px-2 py-1 text-[11px] font-medium hover:opacity-85"
                  style={{ background: "var(--accent-phi-soft)", border: "1px solid var(--border-strong)", color: "var(--accent-phi)" }}
                >
                  <BookOpen size={12} />
                  <span>{isId ? "Konsep & Rumus" : "Glossary"}</span>
                </button>
              )}
            </div>
          </div>

        {provenance.kind === "receipt" && (
          <CalculationReceiptView
            receipt={provenance.receipt}
            isId={isId}
            onOpenSeries={openSeriesProvenance}
          />
        )}

        {provenance.kind === "pillar" && (
          <div className="mt-4 space-y-4">
            {pillarQuery.isLoading && (
              <div className="text-xs" style={{ color: "var(--ink-muted)" }}>
                {isId ? "Memuat audit sumber data..." : "Loading data provenance..."}
              </div>
            )}

            {pillarQuery.isError && (
              <DrawerNotice
                isError
                message={isId ? "Gagal memuat data lineage pilar. Coba muat ulang." : "Failed to load pillar lineage data. Please retry."}
                retryLabel={isId ? "Coba Lagi" : "Retry"}
                onRetry={() => void pillarQuery.refetch()}
              />
            )}

            {!pillarQuery.isLoading && !pillarQuery.isError && !l1Node && l3Nodes.length === 0 && l4Nodes.length === 0 && (
              <DrawerNotice
                message={isId ? "Data lineage pilar belum tersedia untuk blok ini." : "No pillar lineage records are available for this block yet."}
              />
            )}

            {l1Node && (
              <div className="space-y-2">
                <LayerBeginnerBox
                  badge={isId ? "Tahap 1 · L1" : "Stage 1 · L1"}
                  glossaryKey="lineage_l1"
                  onOpenGlossary={openGlossary}
                  title={isId ? "Skor & Status Pilar" : "Pillar Score & State"}
                  text={
                    isId
                      ? "Hasil akhir pilar yang masuk ke Skor Rezim. Z-score positif (+) berarti ramah aset risiko (RISK-ON); negatif (−) berarti tekanan atau kewaspadaan (RISK-OFF)."
                      : "Final pillar score feeding the Regime Score. Positive (+) favors risk assets (RISK-ON); negative (−) flags tightening or stress (RISK-OFF)."
                  }
                />
                <div className="hairline-subtle space-y-2 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-num text-xs font-semibold">
                      {isId ? "Sinyal Pilar" : "Pillar Signal"}: {l1Node.state ?? "-"} · z ={" "}
                      {formatSigned(l1Node.value, 3)}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono-num text-[11px]" style={{ color: "var(--ink-muted)" }}>
                        {isId ? "per" : "as of"} {l1Node.ts ?? "-"}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyPillarJson}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-[4px] px-2 py-0.5 text-[10px] font-medium hover:opacity-85"
                        style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-subtle)", color: "var(--ink-primary)" }}
                      >
                        {copiedPillarJson ? <Check size={11} style={{ color: "var(--semantic-profit)" }} /> : <Copy size={11} />}
                        <span>{copiedPillarJson ? (isId ? "Disalin" : "Copied") : isId ? "Salin JSON" : "Copy JSON"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadPillarCsv}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-[4px] px-2 py-0.5 text-[10px] font-medium hover:opacity-85"
                        style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-subtle)", color: "var(--ink-primary)" }}
                      >
                        <FileCsv size={11} />
                        <span>{isId ? "Unduh CSV" : "Download CSV"}</span>
                      </button>
                    </div>
                  </div>
                  {l1Lineage?.z_formula && (
                    <div
                      className="font-mono-num rounded-[4px] px-2.5 py-1.5 text-xs"
                      style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", color: "var(--accent-phi)" }}
                    >
                      {l1Lineage.z_formula}
                    </div>
                  )}
                </div>
              </div>
            )}

            {l1Lineage?.parts_detail && l1Lineage.parts_detail.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                  {isId ? "Tahap 2 · Komponen Seri Data & Arah Tanda" : "Stage 2 · Component Series & Polarity"}
                </h4>
                <LayerBeginnerBox
                  badge={isId ? "Tahap 2 · L2" : "Stage 2 · L2"}
                  glossaryKey="lineage_l2"
                  onOpenGlossary={openGlossary}
                  title={isId ? "Cara Membaca Komponen" : "How to Read Components"}
                  text={
                    isId
                      ? "Peran 'Masuk rumus Z-score' menentukan skor angka; 'Penentu label' memberi status kondisi. Tanda −1 artinya bila angka ekonomi naik, skor pasar justru turun (misalnya bunga riil atau klaim pengangguran naik = beban pasar)."
                      : "'Feeds Z-score math' drives the numeric score; 'Drives state label' sets the condition badge. Sign −1 means rising values weigh on risk assets (such as higher real yields or jobless claims)."
                  }
                />
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr style={{ borderBottom: "1px solid var(--border-subtle)", color: "var(--ink-muted)" }}>
                        <th className="py-1.5 pr-2">{isId ? "Seri & Artinya" : "Series & Meaning"}</th>
                        <th className="py-1.5 pr-2">{isId ? "Peran" : "Role"}</th>
                        <th className="py-1.5 pr-2">{isId ? "Tanda" : "Sign"}</th>
                        <th className="py-1.5 pr-2">{isId ? "Bobot" : "Weight"}</th>
                        <th className="py-1.5 pr-2">Raw z</th>
                        <th className="py-1.5 pr-2">{isId ? "Jendela" : "Window"}</th>
                        <th className="py-1.5">{isId ? "Tanggal" : "Latest"}</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono-num">
                      {l1Lineage.parts_detail.map((part) => {
                        const g = getSeriesBeginnerGuide(part.series_id)
                        return (
                          <tr key={part.series_id} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                            <td className="py-2 pr-2">
                              <button type="button" onClick={() => openSeriesProvenance(part.series_id)} className="inline-flex cursor-pointer items-center gap-1 underline hover:opacity-80" style={{ color: "var(--accent-phi)" }}>
                                {part.series_id}
                                <ArrowRight size={11} />
                              </button>
                              <div className="mt-0.5 font-sans text-[10px] leading-snug" style={{ color: "var(--ink-secondary)" }}>
                                {isId ? g.explainsId : g.explainsEn}
                              </div>
                            </td>
                            <td className="py-2 pr-2 font-sans text-[11px]">{explainRole(part.role, isId)}</td>
                            <td className="py-2 pr-2 font-semibold" style={{ color: part.sign > 0 ? "var(--semantic-profit)" : "var(--semantic-loss)" }}>
                              {part.sign > 0 ? "+1" : "−1"}
                            </td>
                            <td className="py-2 pr-2 whitespace-nowrap">{typeof part.weight === "number" ? `${(part.weight * 100).toFixed(0)}%` : "-"}</td>
                            <td className="py-2 pr-2">{formatSigned(part.z, 3)}</td>
                            <td className="py-2 pr-2 whitespace-nowrap">{explainWindow(part.window, isId)}</td>
                            <td className="py-2 whitespace-nowrap">{part.ts ?? "-"}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {l3Nodes.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openGlossary("lineage_l3")}
                    className="font-mono-num cursor-pointer rounded-[3px] border border-[var(--accent-phi)]/40 bg-[var(--accent-phi-soft)]/40 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-phi)] hover:opacity-85"
                  >
                    L3
                  </button>
                  <h4 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                    {isId ? `Tahap 3 · Observasi Resmi Terverifikasi (${l3Nodes.length})` : `Stage 3 · Verified Official Observations (${l3Nodes.length})`}
                  </h4>
                </div>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {l3Nodes.slice(0, 10).map((n, idx) => {
                    const sid = String(n.id ?? "").replace(/^obs:/, "").split("@")[0]
                    const g = getSeriesBeginnerGuide(sid)
                    return (
                      <div key={`${n.id ?? idx}`} className="hairline-subtle space-y-1 p-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-mono-num truncate font-semibold">{n.label_en ?? n.id}</div>
                          <div className="font-mono-num shrink-0 font-semibold" style={{ color: "var(--accent-phi)" }}>
                            {formatNumber(n.value, 3)} {n.unit ?? ""}
                          </div>
                        </div>
                        <div className="text-[10px] leading-snug" style={{ color: "var(--ink-secondary)" }}>
                          {isId ? g.readId : g.readEn}
                        </div>
                        <div className="font-mono-num text-[10px]" style={{ color: "var(--ink-muted)" }}>
                          {n.ts ?? "-"} · {n.source ?? "-"} · vintage: {n.vintage ?? "realtime"}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {l4Nodes.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openGlossary("lineage_l4")}
                    className="font-mono-num cursor-pointer rounded-[3px] border border-[var(--accent-phi)]/40 bg-[var(--accent-phi-soft)]/40 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-phi)] hover:opacity-85"
                  >
                    L4
                  </button>
                  <h4 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                    {isId ? `Tahap 4 · Riwayat Pembaruan Sumber (${l4Nodes.length})` : `Stage 4 · Source Update Verification (${l4Nodes.length})`}
                  </h4>
                </div>
                <div className="space-y-1.5 text-[11px]">
                  {l4Nodes.slice(0, 6).map((n, idx) => {
                    const st = n.attrs?.status ?? n.state ?? "OK"
                    const rows = n.attrs?.rows
                    const target = n.attrs?.target ?? n.label_en ?? n.id
                    return (
                      <div key={`${n.id ?? idx}`} className="hairline-subtle flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 font-mono-num">
                        <div className="min-w-0">
                          <div className="truncate font-semibold">{target}</div>
                          <div className="text-[10px]" style={{ color: "var(--ink-muted)" }}>
                            {n.source ?? (isId ? "Sumber Resmi" : "Official Source")}
                            {rows !== undefined ? ` · ${rows} ${isId ? "observasi" : "observations"}` : ""}
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="rounded-[2px] px-1.5 py-0.5 text-[10px] font-semibold" style={{ background: "var(--bg-surface)", color: st === "OK" ? "var(--semantic-profit)" : "var(--semantic-loss)" }}>
                            {st}
                          </span>
                          <div className="mt-0.5 text-[10px]" style={{ color: "var(--ink-muted)" }}>{formatTimestamp(n.fetched_at ?? n.ts, timezone)}</div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {pillarQuery.data?.blockSeries && pillarQuery.data.blockSeries.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                  {isId ? "Semua Seri Data Dalam Blok Ini" : "All Data Series in This Block"}
                </h4>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {pillarQuery.data.blockSeries.map((s) => (
                    <button key={s.seriesId} type="button" onClick={() => openSeriesProvenance(s.seriesId)} className="hairline-subtle flex cursor-pointer items-center justify-between p-2 text-left text-xs transition-opacity hover:opacity-85">
                      <div className="min-w-0">
                        <div className="font-mono-num truncate font-semibold" style={{ color: "var(--accent-phi)" }}>{s.seriesId}</div>
                        <div className="truncate text-[11px]" style={{ color: "var(--ink-secondary)" }}>{s.name}</div>
                      </div>
                      <span className="font-mono-num ml-2 text-[10px]" style={{ color: "var(--ink-muted)" }}>{s.freq} · {s.primarySource}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {lineageEnvelope?.gaps && lineageEnvelope.gaps.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openGlossary("lineage_l4")}
                    className="font-mono-num cursor-pointer rounded-[3px] border border-[var(--accent-phi)]/40 bg-[var(--accent-phi-soft)]/40 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-phi)] hover:opacity-85"
                  >
                    L4
                  </button>
                  <h4 className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--ink-muted)" }}>
                    {isId ? "Catatan Audit & Kesenjangan Data" : "Audit Notes & Data Gaps"}
                  </h4>
                </div>
                {lineageEnvelope.gaps.map((g, idx) => {
                  const rawMsg = isId ? (g.message_id ?? g.message_en ?? g.detail ?? "") : (g.message_en ?? g.message_id ?? g.detail ?? "")
                  const parsed = parseStructuredGuideText(rawMsg, isId)
                  return (
                    <div key={`${g.code}-${idx}`} className="hairline-subtle space-y-1 p-2.5 text-xs" style={{ color: "var(--ink-secondary)" }}>
                      <span className="font-mono-num mr-2 font-semibold" style={{ color: "var(--semantic-warn)" }}>{g.code}</span>
                      {parsed.length > 1 ? (
                        <div className="mt-1 space-y-1">
                          {parsed.map((sec, sIdx) => (
                            <div key={`${g.code}-${sIdx}`}>
                              <strong style={{ color: "var(--ink-primary)" }}>{sec.label}: </strong>
                              <span>{sec.body}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span>{parsed[0]?.body ?? rawMsg}</span>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {provenance.kind === "series" && (
          <div className="space-y-3">
            {seriesQuery.isError && (
              <div className="mt-4">
                <DrawerNotice
                  isError
                  message={isId ? `Gagal memuat histori seri ${provenance.seriesId}.` : `Failed to load history for series ${provenance.seriesId}.`}
                  retryLabel={isId ? "Coba Lagi" : "Retry"}
                  onRetry={() => void seriesQuery.refetch()}
                />
              </div>
            )}
            <ProvenanceSeriesView
              seriesId={provenance.seriesId}
              isId={isId}
              timezone={timezone}
              vintage={vintage}
              onChangeVintage={setVintage}
              isLoading={seriesQuery.isLoading}
              isError={seriesQuery.isError}
              onRetry={() => void seriesQuery.refetch()}
              data={seriesQuery.data}
            />
          </div>
        )}
        {provenance.kind === "receipt" ? (
          <SheetPrimitive.Close type="button" aria-label="Close Audit" disabled={Boolean(glossaryKey)} className={DRAWER_CLOSE_BTN_CLASS}>
            <X size={14} />
          </SheetPrimitive.Close>
        ) : (
          <SheetPrimitive.Close type="button" aria-label="Close Provenance" disabled={Boolean(glossaryKey)} className={DRAWER_CLOSE_BTN_CLASS}>
            <X size={14} />
          </SheetPrimitive.Close>
        )}
        </SheetPrimitive.Content>
        </SheetPrimitive.Portal>
      )}
    </Sheet>
  )
}
