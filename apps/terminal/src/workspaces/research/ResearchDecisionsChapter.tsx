import { useMemo, useState } from "react"
import {
  ArrowRight,
  CheckCircle,
  Flask,
  MagnifyingGlass,
  ShieldCheck,
  WarningOctagon
} from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { ResearchGovernancePayload } from "./researchTypes"

interface GovernanceProps {
  readonly governance: ResearchGovernancePayload
}

function decisionCategoryLabel(cat: string, isId: boolean): string {
  if (cat === "MODEL") return isId ? "Model & Sinyal" : "Model & Signals"
  if (cat === "DATA_POLICY") return isId ? "Kebijakan Data" : "Data Policy"
  if (cat === "PRODUCT") return isId ? "Produk" : "Product"
  if (cat === "OPERATIONAL") return isId ? "Operasional" : "Operational"
  return cat
}

function decisionStatusVariant(st: string): "profit" | "phi" | "warn" | "loss" | "secondary" {
  if (st === "FIXED") return "profit"
  if (st === "ACTIVE POLICY") return "phi"
  return "secondary"
}

export function ResearchDecisionsSection({ governance }: GovernanceProps) {
  const { locale } = useTerminal()
  const isId = locale === "id"
  const [catFilter, setCatFilter] = useState<string>("ALL")
  const [query, setQuery] = useState("")

  const filteredActive = useMemo(() => {
    const q = query.trim().toLowerCase()
    return governance.decisions.active.filter((d) => {
      if (catFilter !== "ALL" && d.category !== catFilter) return false
      if (!q) return true
      return (
        d.id.toLowerCase().includes(q) ||
        d.title_id.toLowerCase().includes(q) ||
        d.title_en.toLowerCase().includes(q) ||
        d.summary_id.toLowerCase().includes(q) ||
        d.summary_en.toLowerCase().includes(q) ||
        d.rationale_id.toLowerCase().includes(q) ||
        d.rationale_en.toLowerCase().includes(q)
      )
    })
  }, [governance.decisions.active, catFilter, query])

  return (
    <div className="space-y-4">
      <FunnelPanel
        title={
          isId
            ? `Log Keputusan Arsitektur & Kebijakan Aktif (${governance.decisions.active.length} ADR / Policy)`
            : `Architecture Decision Register & Active Policies (${governance.decisions.active.length} ADR / Policies)`
        }
        stage="MAIN"
        asOfUtc={governance.built_at_utc}
        beginnerSummary={
          isId
            ? "Mencatat secara transparan seluruh keputusan desain model, kebijakan data, arah produk, dan operasional beserta commit, bukti verifikasi, dan alasan perhitungannya. Ditampilkan penuh bagi seluruh anggota sebagai landasan integritas Glass-Box."
            : "Records every model design decision, data policy, product pivot, and operational ruling transparently alongside commits, verification evidence, and rationale as the Glass-Box integrity record."
        }
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative w-full max-w-sm">
              <MagnifyingGlass
                size={13}
                className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[var(--ink-muted)]"
              />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isId ? "Cari ID (I-075, D-032) atau topik..." : "Search ID (I-075, D-032) or topic..."}
                className="h-8 pl-8 text-xs"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {["ALL", "MODEL", "DATA_POLICY", "PRODUCT", "OPERATIONAL"].map((c) => (
                <Button
                  key={c}
                  size="xs"
                  variant={catFilter === c ? "default" : "secondary"}
                  onClick={() => setCatFilter(c)}
                >
                  {c === "ALL" ? (isId ? "Semua" : "All") : decisionCategoryLabel(c, isId)}
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            {filteredActive.map((dec) => (
              <div
                key={dec.id}
                className="space-y-2 rounded-[6px] border border-border bg-secondary/35 p-3.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="phi">{dec.id}</Badge>
                    <Badge variant={decisionStatusVariant(dec.status)}>{dec.status}</Badge>
                    <Badge variant="outline">{decisionCategoryLabel(dec.category, isId)}</Badge>
                    <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                      {dec.date} · {dec.commit}
                    </span>
                  </div>
                </div>
                <h4 className="text-sm font-semibold text-foreground">
                  {isId ? dec.title_id : dec.title_en}
                </h4>
                <p className="leading-relaxed text-[var(--ink-secondary)]">
                  {isId ? dec.summary_id : dec.summary_en}
                </p>
                <div className="rounded-[4px] border border-border bg-card/70 px-3 py-2 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                  <span className="font-semibold text-foreground">
                    {isId ? "Alasan & Dampak: " : "Rationale & Impact: "}
                  </span>
                  {isId ? dec.rationale_id : dec.rationale_en}
                </div>
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                  {isId ? "Bukti Verifikasi: " : "Verification Evidence: "}
                  {dec.evidence}
                </div>
              </div>
            ))}
          </div>
        </div>
      </FunnelPanel>

      <FunnelPanel
        title={
          isId
            ? `Arsip Riset Ditinggalkan & Ditolak (${governance.decisions.superseded.length} Catatan Transparansi Negatif)`
            : `Retired & Rejected Research Archive (${governance.decisions.superseded.length} Negative-Transparency Records)`
        }
        stage="AUDIT"
        beginnerSummary={
          isId
            ? "Sistem yang kredibel tidak menyembunyikan eksperimen yang gagal atau seri yang keliru. Bagian ini mendokumentasikan kode, riset, dan sumber data yang sengaja dicabut atau ditolak agar sejarah keputusan tetap jujur."
            : "Credible systems never hide retired experiments or rejected feeds. This archive documents deleted modules, superseded intraday eras, and rejected series so design history stays intact."
        }
      >
        <div className="grid gap-3 md:grid-cols-2">
          {governance.decisions.superseded.map((item) => (
            <div
              key={item.id}
              className="space-y-2 rounded-[6px] border border-[var(--semantic-loss)]/30 bg-[var(--semantic-loss-soft)]/40 p-3.5 text-xs"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="loss">{item.status}</Badge>
                <Badge variant="outline">{item.id}</Badge>
                <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">{item.date}</span>
              </div>
              <h4 className="font-semibold text-foreground">
                {isId ? item.title_id : item.title_en}
              </h4>
              <p className="text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                {isId ? item.reason_id : item.reason_en}
              </p>
            </div>
          ))}
        </div>
      </FunnelPanel>
    </div>
  )
}

export function ResearchDataIntegritySection({ governance }: GovernanceProps) {
  const { locale, openSeriesProvenance, setWorkspace } = useTerminal()
  const isId = locale === "id"
  const [lagQuery, setLagQuery] = useState("")
  const [lagOnlyFirstPrint, setLagOnlyFirstPrint] = useState(false)
  const [showAllAnchors, setShowAllAnchors] = useState(false)

  const filteredLags = useMemo(() => {
    const q = lagQuery.trim().toLowerCase()
    return governance.publication_lags.series.filter((r) => {
      if (lagOnlyFirstPrint && !r.has_first_print) return false
      if (!q) return true
      return (
        r.series_id.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.primary_source.toLowerCase().includes(q)
      )
    })
  }, [governance.publication_lags.series, lagQuery, lagOnlyFirstPrint])

  const visibleAnchors = showAllAnchors
    ? governance.golden_anchors.anchors
    : governance.golden_anchors.anchors.slice(0, 18)

  return (
    <div className="space-y-4">
      <FunnelPanel
        title={
          isId
            ? "Hierarki Kepercayaan Sumber Data (Tier-0 Resmi vs Paid vs Gray-Zone)"
            : "Data Source Trust Hierarchy (Tier-0 Official vs Paid vs Gray-Zone)"
        }
        stage="MAIN"
        beginnerSummary={
          isId
            ? "Tidak semua sumber data memiliki derajat kepastian yang sama. Sumber gray-zone wajib degradable dan dilarang menjadi satu-satunya landasan headline atau skor."
            : "Not all feeds carry equal reliability. Gray-zone sources must degrade gracefully and can never serve as the sole basis of a headline or verdict."
        }
      >
        <div className="grid gap-3 lg:grid-cols-3">
          {governance.source_hierarchy.map((tier) => (
            <div
              key={tier.tier}
              className="flex flex-col justify-between space-y-3 rounded-[6px] border border-border bg-secondary/35 p-4"
            >
              <div className="space-y-2">
                <Badge
                  variant={
                    tier.tier === "TIER_0" ? "profit" : tier.tier === "TIER_1" ? "phi" : "warn"
                  }
                >
                  {tier.tier}
                </Badge>
                <h4 className="text-xs font-semibold text-foreground">
                  {isId ? tier.label_id : tier.label_en}
                </h4>
                <p className="text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                  {isId ? tier.policy_id : tier.policy_en}
                </p>
              </div>
              <div className="space-y-2 border-t border-border pt-2.5">
                {tier.sources.map((src) => (
                  <div key={src.name} className="text-[11px]">
                    <div className="font-semibold text-foreground">{src.name}</div>
                    <div className="text-[10px] leading-snug text-[var(--ink-muted)]">{src.data}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </FunnelPanel>

      <FunnelPanel
        title={
          isId
            ? `Jebakan & Keterbatasan Data yang Dikenali (${governance.known_traps.length} Batasan Jujur)`
            : `Known Data Traps & Honest Limitations (${governance.known_traps.length} Documented Traps)`
        }
        stage="AUDIT"
      >
        <div className="grid gap-3 md:grid-cols-2">
          {governance.known_traps.map((trap) => (
            <div
              key={trap.id}
              className="space-y-1.5 rounded-[6px] border border-border bg-secondary/40 p-3.5 text-xs"
            >
              <div className="flex items-center gap-2">
                <WarningOctagon
                  size={15}
                  className={
                    trap.severity === "HIGH"
                      ? "text-[var(--semantic-loss)]"
                      : "text-[var(--semantic-warn)]"
                  }
                />
                <Badge variant={trap.severity === "HIGH" ? "loss" : "warn"}>{trap.severity}</Badge>
                <h4 className="font-semibold text-foreground">
                  {isId ? trap.title_id : trap.title_en}
                </h4>
              </div>
              <p className="text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                {isId ? trap.detail_id : trap.detail_en}
              </p>
            </div>
          ))}
        </div>
      </FunnelPanel>

      <FunnelPanel
        title={
          isId
            ? `Tabel Jeda Publikasi (PUBLICATION_LAG_DAYS · ${governance.publication_lags.total_series_with_explicit_lag} Seri) & Cakupan Vintage ALFRED`
            : `Publication Lag Registry (PUBLICATION_LAG_DAYS · ${governance.publication_lags.total_series_with_explicit_lag} Series) & ALFRED Vintage Coverage`
        }
        stage="RAW"
        beginnerSummary={
          isId
            ? "Diekstrak langsung dari PUBLICATION_LAG_DAYS di calibration_backtest.py dan tabel raw_observations. Data bulanan/kuartalan seperti FEDBOARD:EBP (+45d), PCEPILFE (+60d), dan BIS Credit Gap (+240d) memiliki jeda rilis alami sehingga tidak boleh diperlakukan sebagai feed real-time."
            : "Extracted directly from PUBLICATION_LAG_DAYS in calibration_backtest.py and live raw_observations. Monthly/quarterly prints like FEDBOARD:EBP (+45d), PCEPILFE (+60d), and BIS Credit Gap (+240d) carry natural release lags and must never be treated as real-time."
        }
        headerRight={
          <Badge variant="profit">
            ALFRED First-Print: {governance.publication_lags.alfred_first_print_series_count} seri
          </Badge>
        }
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative w-full max-w-sm">
              <MagnifyingGlass
                size={13}
                className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[var(--ink-muted)]"
              />
              <Input
                value={lagQuery}
                onChange={(e) => setLagQuery(e.target.value)}
                placeholder={isId ? "Cari series_id atau sumber..." : "Filter series_id or source..."}
                className="h-8 pl-8 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="xs"
                variant={lagOnlyFirstPrint ? "default" : "secondary"}
                onClick={() => setLagOnlyFirstPrint((v) => !v)}
              >
                {isId ? "Hanya Seri ALFRED First-Print" : "ALFRED First-Print Only"}
              </Button>
              <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                Default: D +{governance.publication_lags.default_freq_lag_days.D ?? 1}d · W +
                {governance.publication_lags.default_freq_lag_days.W ?? 7}d · M +
                {governance.publication_lags.default_freq_lag_days.M ?? 45}d · Q +
                {governance.publication_lags.default_freq_lag_days.Q ?? 150}d
              </span>
            </div>
          </div>

          <div className="max-h-96 overflow-y-auto overflow-x-auto rounded-[4px] border border-border">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 bg-card">
                <tr className="border-b border-border text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                  <th className="px-3 py-2">Series ID</th>
                  <th className="px-3 py-2">{isId ? "Nama" : "Name"}</th>
                  <th className="px-3 py-2">Freq</th>
                  <th className="px-3 py-2 text-right">{isId ? "Lag (Hari)" : "Lag (Days)"}</th>
                  <th className="px-3 py-2">{isId ? "ALFRED First-Print" : "ALFRED First-Print"}</th>
                </tr>
              </thead>
              <tbody>
                {filteredLags.map((row) => (
                  <tr key={row.series_id} className="border-b border-border/50 last:border-0">
                    <td className="px-3 py-1.5">
                      <button
                        type="button"
                        onClick={() => openSeriesProvenance(row.series_id)}
                        className="font-mono-num cursor-pointer text-[11px] font-semibold text-[var(--accent-phi)] hover:underline"
                      >
                        {row.series_id}
                      </button>
                    </td>
                    <td className="px-3 py-1.5 text-[11px] text-[var(--ink-secondary)]">{row.name}</td>
                    <td className="font-mono-num px-3 py-1.5 text-[11px]">{row.freq || "—"}</td>
                    <td className="font-mono-num px-3 py-1.5 text-right font-semibold">
                      +{row.lag_days}d
                    </td>
                    <td className="px-3 py-1.5">
                      {row.has_first_print ? (
                        <Badge variant="profit">
                          {row.first_print_rows.toLocaleString()} ({row.first_print_min_ts?.slice(0, 4)}–
                          {row.first_print_max_ts?.slice(0, 4)})
                        </Badge>
                      ) : (
                        <Badge variant="secondary">Lag-Modeled</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </FunnelPanel>

      <FunnelPanel
        title={
          isId
            ? `Ringkasan Gate Verifikasi — Golden Anchors (${governance.golden_anchors.total_anchors} Jangkar)`
            : `Verification Gate Summary — Golden Anchors (${governance.golden_anchors.total_anchors} Anchors)`
        }
        stage="AUDIT"
        headerRight={
          <Button size="xs" variant="outline" onClick={() => setWorkspace("AUDIT")}>
            <ShieldCheck size={12} />
            <span>{isId ? "Buka Tab AUDIT Live" : "Open Live AUDIT Tab"}</span>
            <ArrowRight size={11} />
          </Button>
        }
      >
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {governance.golden_anchors.by_source.map((s) => (
              <Badge key={s.source} variant="secondary">
                {s.source}: {s.count}
              </Badge>
            ))}
          </div>

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {visibleAnchors.map((a) => (
              <div
                key={`${a.series_id}-${a.anchor_date}`}
                className="rounded-[4px] border border-border bg-secondary/35 px-3 py-2 text-[11px]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num font-semibold text-foreground">{a.series_id}</span>
                  <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                    @{a.anchor_date}
                  </span>
                </div>
                <div className="font-mono-num mt-0.5 text-[var(--accent-phi)]">
                  expected={String(a.expected)} · tol=±{String(a.tolerance)}
                </div>
                <div className="mt-0.5 truncate text-[10px] text-[var(--ink-muted)]">
                  {a.provenance}
                </div>
              </div>
            ))}
          </div>

          {governance.golden_anchors.anchors.length > 18 && (
            <Button
              size="xs"
              variant="secondary"
              onClick={() => setShowAllAnchors((v) => !v)}
            >
              {showAllAnchors
                ? isId
                  ? "Tampilkan Lebih Ringkas"
                  : "Show Less"
                : isId
                  ? `Tampilkan Seluruh ${governance.golden_anchors.total_anchors} Golden Anchors`
                  : `Show All ${governance.golden_anchors.total_anchors} Golden Anchors`}
            </Button>
          )}
        </div>
      </FunnelPanel>
    </div>
  )
}

function queueStatusVariant(st: string): "profit" | "phi" | "warn" | "loss" | "outline" {
  const up = st.toUpperCase()
  if (up.includes("REJECTED") || up.includes("FAILED") || up.includes("FAIL")) return "loss"
  if (up.includes("CONDITIONAL")) return "phi"
  if (up.includes("IMPLEMENTED") || up.includes("PASSED")) return "profit"
  if (up.includes("GATED") || up.includes("QUEUED")) return "warn"
  return "outline"
}

export function ResearchQueueSection({ governance }: GovernanceProps) {
  const { locale } = useTerminal()
  const isId = locale === "id"

  return (
    <FunnelPanel
      title={
        isId
          ? `Antrean Riset Terbuka (${governance.open_research_queue.length} Hipotesis & Eksperimen Terukur)`
          : `Open Research Queue (${governance.open_research_queue.length} Gated Hypotheses & Experiments)`
      }
      stage="MAIN"
      beginnerSummary={
        isId
          ? "Setiap pengembangan model berikutnya wajib memiliki hipotesis eksplisit, syarat pemicu (kapan data cukup matang untuk diuji), dan kriteria lulus kuantitatif PIT agar sistem tidak pernah diubah secara serampangan."
          : "Every upcoming model iteration must declare an explicit hypothesis, a data-maturity trigger condition, and strict quantitative PIT pass criteria before touching production weights."
      }
    >
      <div className="space-y-3">
        {governance.open_research_queue.map((item) => (
          <div
            key={item.id}
            className="space-y-2.5 rounded-[6px] border border-border bg-secondary/35 p-4 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <Flask size={14} className="text-[var(--accent-phi)]" />
                <Badge variant="phi">{item.id}</Badge>
                <Badge
                  variant={
                    item.priority === "HIGH"
                      ? "loss"
                      : item.priority === "MEDIUM"
                        ? "warn"
                        : "secondary"
                  }
                >
                  {item.priority}
                </Badge>
                <Badge variant={queueStatusVariant(item.status)}>{item.status}</Badge>
              </div>
              <div className="flex flex-wrap gap-1">
                {item.assets.map((sym) => (
                  <Badge key={sym} variant="secondary">
                    {sym}
                  </Badge>
                ))}
              </div>
            </div>

            <h3 className="text-sm font-semibold text-foreground">
              {isId ? item.title_id : item.title_en}
            </h3>

            <p className="leading-relaxed text-[var(--ink-secondary)]">
              <span className="font-semibold text-foreground">
                {isId ? "Hipotesis: " : "Hypothesis: "}
              </span>
              {isId ? item.hypothesis_id : item.hypothesis_en}
            </p>

            {(item.outcome_id || item.outcome_en) && (() => {
              const tone = queueStatusVariant(item.status)
              const boxClass =
                tone === "loss"
                  ? "border-[var(--semantic-loss)]/35 bg-[var(--semantic-loss-soft)]/35"
                  : tone === "profit"
                    ? "border-[var(--semantic-profit)]/35 bg-[var(--semantic-profit-soft)]/30"
                    : "border-[var(--accent-phi)]/35 bg-[var(--accent-phi-soft)]/30"
              const titleClass =
                tone === "loss"
                  ? "text-[var(--semantic-loss)]"
                  : tone === "profit"
                    ? "text-[var(--semantic-profit)]"
                    : "text-[var(--accent-phi)]"
              return (
                <div className={`rounded-[4px] border p-2.5 text-[11px] leading-relaxed text-foreground ${boxClass}`}>
                  <div className={`font-mono-num mb-1 flex flex-wrap items-center justify-between gap-1 text-[10px] font-semibold tracking-wider uppercase ${titleClass}`}>
                    <span>{isId ? "Hasil Studi PIT & Putusan" : "PIT Study Outcome & Decision"}</span>
                    {item.study_doc && (
                      <span className="font-normal text-[var(--ink-muted)] normal-case">
                        {item.study_doc}
                      </span>
                    )}
                  </div>
                  <div>{isId ? item.outcome_id ?? item.outcome_en : item.outcome_en ?? item.outcome_id}</div>
                </div>
              )
            })()}

            <div className="grid gap-2.5 md:grid-cols-2">
              <div className="rounded-[4px] border border-border bg-card/70 p-2.5 text-[11px]">
                <div className="font-mono-num mb-1 text-[10px] font-semibold tracking-wider text-[var(--semantic-warn)] uppercase">
                  {isId ? "Syarat Pemicu (Trigger)" : "Trigger Condition"}
                </div>
                <div className="leading-relaxed text-[var(--ink-secondary)]">
                  {isId ? item.trigger_id : item.trigger_en}
                </div>
              </div>
              <div className="rounded-[4px] border border-border bg-card/70 p-2.5 text-[11px]">
                <div className="font-mono-num mb-1 flex items-center gap-1 text-[10px] font-semibold tracking-wider text-[var(--semantic-profit)] uppercase">
                  <CheckCircle size={12} />
                  <span>{isId ? "Kriteria Lulus (Pass Gate)" : "Quantitative Pass Gate"}</span>
                </div>
                <div className="leading-relaxed text-[var(--ink-secondary)]">
                  {isId ? item.pass_criteria_id : item.pass_criteria_en}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </FunnelPanel>
  )
}
