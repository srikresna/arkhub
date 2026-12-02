import { useMemo, useState } from "react"
import {
  ArrowRight,
  BookOpen,
  GitBranch,
  Info,
  MagnifyingGlass,
  SlidersHorizontal
} from "@phosphor-icons/react"
import { useTerminal } from "@/context/TerminalContext"
import { FunnelPanel } from "@/components/funnel/FunnelPanel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import type { ResearchModelsPayload } from "./researchTypes"

interface ResearchModelsChapterProps {
  readonly models: ResearchModelsPayload
  readonly initialSymbol?: string
}

function evidenceVariant(status: string): "profit" | "phi" | "warn" | "loss" | "secondary" {
  if (status === "CONFIRMED_EDGE") return "profit"
  if (status === "ASYMMETRIC_GUARD") return "phi"
  if (status === "CONDITIONAL_EDGE") return "warn"
  if (status === "REDUCED" || status === "DROPPED") return "loss"
  return "secondary"
}

function paramStatusVariant(status: string): "profit" | "phi" | "warn" | "secondary" {
  if (status === "EMPIRICALLY_VALIDATED") return "profit"
  if (status === "LITERATURE_PRIOR") return "phi"
  if (status === "DAY1_PLACEHOLDER") return "warn"
  return "secondary"
}

function paramStatusLabel(status: string, isId: boolean): string {
  if (status === "EMPIRICALLY_VALIDATED") {
    return isId ? "Tervalidasi Empiris" : "Empirically Validated"
  }
  if (status === "LITERATURE_PRIOR") {
    return isId ? "Prior Literatur" : "Literature Prior"
  }
  if (status === "DAY1_PLACEHOLDER") {
    return isId ? "Placeholder Hari-1 — Menunggu Data" : "Day-1 Placeholder — Pending Data"
  }
  return status
}

function changelogActionVariant(action: string): "profit" | "phi" | "warn" | "loss" | "secondary" {
  if (action === "INCREASE" || action === "ADD") return "profit"
  if (action === "ASYMMETRIC") return "phi"
  if (action === "REDUCE") return "warn"
  if (action === "DROP") return "loss"
  return "secondary"
}

export function ResearchModelsChapter({ models, initialSymbol }: ResearchModelsChapterProps) {
  const { locale, uiMode, openGlossary, openPillarProvenance, openSeriesProvenance } = useTerminal()
  const isId = locale === "id"
  const [groupFilter, setGroupFilter] = useState<string>("ALL")
  const [selectedSymbol, setSelectedSymbol] = useState<string>(
    initialSymbol || models.impact_matrix.assets[0]?.symbol || "XAUUSD"
  )
  const [paramQuery, setParamQuery] = useState("")
  const [paramStatusFilter, setParamStatusFilter] = useState<string>("ALL")

  const filteredAssets = useMemo(() => {
    if (groupFilter === "ALL") return models.impact_matrix.assets
    return models.impact_matrix.assets.filter((a) => a.group === groupFilter)
  }, [models.impact_matrix.assets, groupFilter])

  const activeAsset = useMemo(() => {
    const found = filteredAssets.find((a) => a.symbol === selectedSymbol)
    return found ?? filteredAssets[0] ?? models.impact_matrix.assets[0] ?? null
  }, [filteredAssets, selectedSymbol, models.impact_matrix.assets])

  const filteredParams = useMemo(() => {
    const q = paramQuery.trim().toLowerCase()
    return models.yaml_parameters.filter((p) => {
      if (paramStatusFilter !== "ALL" && p.status !== paramStatusFilter) return false
      if (!q) return true
      return (
        p.key.toLowerCase().includes(q) ||
        p.family.toLowerCase().includes(q) ||
        p.file.toLowerCase().includes(q) ||
        p.rationale_id.toLowerCase().includes(q) ||
        p.rationale_en.toLowerCase().includes(q) ||
        p.reference.toLowerCase().includes(q)
      )
    })
  }, [models.yaml_parameters, paramQuery, paramStatusFilter])

  return (
    <div className="space-y-4">
      <FunnelPanel
        title={
          isId
            ? "Arsitektur 2-Lapis ΦARK WATCH (Zero-Drift Registry)"
            : "ΦARK WATCH 2-Layer Architecture (Zero-Drift Registry)"
        }
        stage="MAIN"
        glossaryKey="regime_score"
        asOfUtc={models.built_at_utc}
        beginnerSummary={
          isId
            ? models.architecture.philosophy_id
            : models.architecture.philosophy_en
        }
        headerRight={
          <Badge variant="profit">
            {isId ? "ZERO DRIFT · DARI KODE AKTUAL" : "ZERO DRIFT · LIVE CODE"}
          </Badge>
        }
      >
        <div className="space-y-4">
          <div className="rounded-[4px] border border-[var(--semantic-warn)]/40 bg-[var(--semantic-warn-soft)] px-3.5 py-2.5 text-xs leading-relaxed text-foreground">
            <div className="flex items-start gap-2">
              <Info size={15} className="mt-0.5 shrink-0 text-[var(--semantic-warn)]" />
              <div>
                <span className="font-semibold">
                  {isId ? "Batas Probabilistik EOD-First: " : "EOD-First Probabilistic Boundary: "}
                </span>
                {isId
                  ? models.architecture.probabilistic_boundary_id
                  : models.architecture.probabilistic_boundary_en}
              </div>
            </div>
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            {(models.architecture.layers ?? []).map((layer) => (
              <div
                key={layer.id}
                className="flex flex-col justify-between space-y-3 rounded-[6px] border border-border bg-secondary/40 p-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-foreground">
                      {isId ? layer.title_id : layer.title_en}
                    </h3>
                    <Badge variant="phi">{layer.id === "kompas_v2" ? "L1 · MACRO" : "L2 · 14 ASSETS"}</Badge>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {isId ? layer.role_id : layer.role_en}
                  </p>
                  <div className="font-mono-num rounded-[4px] border border-border bg-card px-2.5 py-1.5 text-[11px] text-[var(--accent-phi)]">
                    {isId ? layer.formula_summary : (layer.formula_summary_en ?? layer.formula_summary)}
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                    <span className="font-semibold text-foreground">
                      {isId ? "Alasan Perhitungan: " : "Calculation Rationale: "}
                    </span>
                    {isId ? layer.rationale_id : layer.rationale_en}
                  </p>
                  <div className="rounded-[4px] border border-border bg-card/70 px-2.5 py-2 text-[11px] leading-relaxed text-[var(--ink-muted)]">
                    {isId ? layer.boundary_note_id : layer.boundary_note_en}
                  </div>
                </div>
                <div className="border-t border-border pt-2">
                  <div className="font-mono-num mb-1 text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                    {isId ? "Sumber Referensi" : "References"}
                  </div>
                  <ul className="space-y-0.5 text-[11px] text-[var(--ink-secondary)]">
                    {layer.references.map((ref) => (
                      <li key={ref}>• {ref}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-muted)]">
            <span className="font-mono-num uppercase">
              {isId ? "Sumber ekstraksi langsung:" : "Direct extraction sources:"}
            </span>
            {models.zero_drift_sources.map((src) => (
              <Badge key={src} variant="outline" className="font-mono-num">
                {src}
              </Badge>
            ))}
          </div>
        </div>
      </FunnelPanel>

      <FunnelPanel
        title={
          isId
            ? "Formula Kompas Utama v2 — 6 Pilar Makro (pillars.py)"
            : "Master Compass v2 Formulas — 6 Macro Pillars (pillars.py)"
        }
        stage="LOCAL"
        glossaryKey="dalio_quadrant"
        beginnerSummary={
          isId
            ? `Bobot total 100% (A 20%, B 20%, C/D/E/F masing-masing 15%). Setiap komponen di-winsorize pada ±${models.kompas_constants.component_z_clip}σ sebelum diagregasi. Ambang RISK-ON > +${models.kompas_constants.regime_risk_on}, RISK-OFF < ${models.kompas_constants.regime_risk_off}. Klik tombol L1→L4 di tiap pilar untuk mengaudit seri mentahnya.`
            : `Weights sum to 100% (A 20%, B 20%, C/D/E/F 15% each). Sub-factors are winsorized at ±${models.kompas_constants.component_z_clip}σ before aggregation. RISK-ON > +${models.kompas_constants.regime_risk_on}, RISK-OFF < ${models.kompas_constants.regime_risk_off}. Click L1→L4 on any pillar to inspect raw series provenance.`
        }
        headerRight={
          <div className="flex items-center gap-1.5">
            {models.kompas_constants.live_regime_score !== null && (
              <Badge variant="phi">
                LIVE {models.kompas_constants.live_regime_score >= 0 ? "+" : ""}
                {models.kompas_constants.live_regime_score.toFixed(2)}
              </Badge>
            )}
            <Badge variant="secondary">clip ±{models.kompas_constants.component_z_clip}σ</Badge>
          </div>
        }
      >
        <div className="space-y-3">
          {models.pillars.map((pillar) => (
            <div
              key={pillar.block}
              className="rounded-[6px] border border-border bg-secondary/35 p-3.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="phi">
                      {isId ? `PILAR ${pillar.block}` : `PILLAR ${pillar.block}`} · {pillar.weight_pct}%
                    </Badge>
                    <h4 className="text-xs font-semibold text-foreground">
                      {isId ? pillar.name_id : pillar.name_en}
                    </h4>
                    {pillar.live_state && (
                      <Badge variant="outline">{pillar.live_state}</Badge>
                    )}
                    {pillar.live_z !== null && (
                      <span
                        className={cn(
                          "font-mono-num text-xs font-semibold",
                          pillar.live_z > 0.25
                            ? "text-[var(--semantic-profit)]"
                            : pillar.live_z < -0.25
                              ? "text-[var(--semantic-loss)]"
                              : "text-[var(--ink-secondary)]"
                        )}
                      >
                        z={pillar.live_z >= 0 ? "+" : ""}
                        {pillar.live_z.toFixed(2)}
                      </span>
                    )}
                  </div>
                  <div className="font-mono-num text-[11px] text-[var(--accent-phi)]">
                    {pillar.formula}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => openGlossary(pillar.glossary_key)}
                  >
                    <BookOpen size={12} />
                    <span>{isId ? "Glosarium" : "Glossary"}</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="xs"
                    className="font-mono-num"
                    onClick={() => openPillarProvenance(pillar.block)}
                  >
                    <GitBranch size={12} />
                    L1→L4
                  </Button>
                </div>
              </div>

              <div className="mt-2.5 overflow-x-auto">
                <table className="w-full border-collapse text-left text-[11px]">
                  <thead>
                    <tr className="border-b border-border text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                      <th className="py-1.5 pr-3">{isId ? "Sub-Komponen" : "Sub-Component"}</th>
                      <th className="py-1.5 pr-3">{isId ? "Seri Data" : "Series"}</th>
                      <th className="py-1.5 pr-3">{isId ? "Bobot" : "Weight"}</th>
                      <th className="py-1.5 pr-3">{isId ? "Tanda" : "Sign"}</th>
                      <th className="py-1.5">{isId ? "Jendela Rolling" : "Rolling Window"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pillar.components.map((comp) => (
                      <tr key={comp.var} className="border-b border-border/50 last:border-0">
                        <td className="font-mono-num py-1.5 pr-3 font-medium text-foreground">
                          {comp.transform}
                        </td>
                        <td className="py-1.5 pr-3">
                          <div className="flex flex-wrap gap-1">
                            {comp.series_ids.map((sid) => (
                              <button
                                key={sid}
                                type="button"
                                onClick={() => openSeriesProvenance(sid)}
                                className="font-mono-num inline-flex min-h-6 cursor-pointer items-center rounded-[3px] border border-border bg-card px-2 py-0.5 text-[10px] text-[var(--ink-secondary)] transition-colors hover:border-[var(--accent-phi)] hover:text-[var(--accent-phi)]"
                              >
                                {sid}
                              </button>
                            ))}
                          </div>
                        </td>
                        <td className="font-mono-num py-1.5 pr-3">
                          {(comp.weight * 100).toFixed(0)}%
                        </td>
                        <td className="font-mono-num py-1.5 pr-3">
                          <Badge variant={comp.sign > 0 ? "profit" : "loss"}>
                            {comp.sign > 0 ? "+1" : "−1"}
                          </Badge>
                        </td>
                        <td className="font-mono-num py-1.5 text-[var(--ink-secondary)]">
                          {comp.window || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {uiMode === "beginner" && (
                <p className="mt-2.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  <span className="font-semibold text-foreground">
                    {isId ? "Alasan & Dasar Desain: " : "Design Rationale: "}
                  </span>
                  {isId ? pillar.rationale_id : pillar.rationale_en}
                </p>
              )}

              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] text-[var(--ink-muted)]">
                <span className="font-mono-num uppercase">
                  {isId ? "Referensi:" : "References:"}
                </span>
                {pillar.references.map((r) => (
                  <span key={r} className="rounded-[2px] bg-card px-1.5 py-0.5 text-[var(--ink-secondary)]">
                    {r}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </FunnelPanel>

      <FunnelPanel
        title={
          isId
            ? `Matriks Bobot & Aturan IMPACT Interaktif (${models.impact_matrix.total_assets} Aset · Pasca I-075)`
            : `Interactive IMPACT Weight & Rule Matrix (${models.impact_matrix.total_assets} Assets · Post I-075)`
        }
        stage="LOCAL"
        beginnerSummary={
          isId
            ? "Seluruh bobot di bawah diekstrak langsung dari arkwatch/publishers/asset_impact.py. Pilih kelas aset dan simbol untuk memeriksa setiap driver aktif, rumus ambang batas, tipe guard asimetris, status bukti empiris PIT, dan sumber referensinya."
            : "Every weight below is extracted live from arkwatch/publishers/asset_impact.py. Filter by asset class and symbol to inspect active drivers, threshold rules, asymmetric guards, PIT evidence status, and references."
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1">
              {["ALL", ...models.impact_matrix.groups].map((grp) => (
                <Button
                  key={grp}
                  variant={groupFilter === grp ? "default" : "secondary"}
                  size="xs"
                  onClick={() => {
                    setGroupFilter(grp)
                    const nextList =
                      grp === "ALL"
                        ? models.impact_matrix.assets
                        : models.impact_matrix.assets.filter((a) => a.group === grp)
                    if (nextList.length > 0 && !nextList.some((a) => a.symbol === selectedSymbol)) {
                      setSelectedSymbol(nextList[0].symbol)
                    }
                  }}
                >
                  {grp}
                </Button>
              ))}
            </div>
            {activeAsset && (
              <div className="font-mono-num flex items-center gap-2 text-[11px] text-[var(--ink-muted)]">
                <span>
                  {activeAsset.symbol} · {activeAsset.driver_count} {isId ? "driver" : "drivers"}
                </span>
                <span>·</span>
                <span>
                  {isId ? "Bobot maks" : "Max weight"}: {activeAsset.max_weight_sum}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {filteredAssets.map((asset) => {
              const isSelected = activeAsset?.symbol === asset.symbol
              return (
                <button
                  key={asset.symbol}
                  type="button"
                  onClick={() => setSelectedSymbol(asset.symbol)}
                  className={cn(
                    "font-mono-num flex cursor-pointer items-center gap-1.5 rounded-[4px] border px-2.5 py-1.5 text-xs transition-colors",
                    isSelected
                      ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                      : "border-border bg-secondary/60 text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-foreground"
                  )}
                >
                  <span>{asset.symbol}</span>
                  <span className="text-[10px] opacity-75">({asset.driver_count})</span>
                </button>
              )
            })}
          </div>

          {activeAsset && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-border bg-secondary/40 px-3 py-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-num font-semibold text-foreground">
                    {activeAsset.symbol}
                  </span>
                  <span className="text-[var(--ink-secondary)]">{activeAsset.name}</span>
                  <Badge variant="outline">{activeAsset.group}</Badge>
                  {activeAsset.cot_code && (
                    <Badge variant="secondary">COT {activeAsset.cot_code}</Badge>
                  )}
                  {activeAsset.cvol_symbol && (
                    <Badge variant="secondary">CVOL {activeAsset.cvol_symbol}</Badge>
                  )}
                  {activeAsset.options_root && (
                    <Badge variant="secondary">OPT {activeAsset.options_root}</Badge>
                  )}
                </div>
                {activeAsset.live_score !== null && (
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono-num text-[11px] text-[var(--ink-muted)]">
                      {isId ? "Skor Live:" : "Live Score:"}
                    </span>
                    <Badge
                      variant={
                        activeAsset.live_verdict === "TAILWIND"
                          ? "profit"
                          : activeAsset.live_verdict === "HEADWIND"
                            ? "loss"
                            : "warn"
                      }
                    >
                      {activeAsset.live_score >= 0 ? "+" : ""}
                      {activeAsset.live_score} · {activeAsset.live_verdict}
                    </Badge>
                  </div>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                      <th className="py-2 pr-3">Driver</th>
                      <th className="py-2 pr-3">{isId ? "Bobot" : "Weight"}</th>
                      <th className="py-2 pr-3">{isId ? "Tipe & Bukti" : "Type & Evidence"}</th>
                      <th className="py-2 pr-3">{isId ? "Aturan & Alasan Perhitungan" : "Rule & Rationale"}</th>
                      <th className="py-2">{isId ? "Live / Seri" : "Live / Series"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeAsset.drivers.map((drv) => (
                      <tr key={drv.id} className="border-b border-border/60 align-top last:border-0">
                        <td className="py-2.5 pr-3">
                          <div className="font-medium text-foreground">
                            {isId ? drv.label_id : drv.label_en}
                          </div>
                          <div className="font-mono-num mt-0.5 flex items-center gap-1.5 text-[10px] text-[var(--ink-muted)]">
                            <span>{drv.id}</span>
                            <span>·</span>
                            <span>{drv.domain}</span>
                          </div>
                        </td>
                        <td className="font-mono-num py-2.5 pr-3 whitespace-nowrap">
                          <span className="font-semibold text-foreground">w={drv.weight}</span>
                          {drv.weight_min !== drv.weight && (
                            <div className="text-[10px] text-[var(--ink-muted)]">
                              {isId ? `normal w=${drv.weight_min}` : `calm w=${drv.weight_min}`}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="flex flex-col gap-1">
                            <Badge variant={evidenceVariant(drv.evidence_status)}>
                              {drv.evidence_status}
                            </Badge>
                            <Badge variant="outline">{drv.driver_type}</Badge>
                          </div>
                        </td>
                        <td className="max-w-xl py-2.5 pr-3">
                          <div className="text-[11px] font-medium text-foreground">
                            {isId ? drv.rule_id : drv.rule_en}
                          </div>
                          <p className="mt-1 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                            {isId ? drv.rationale_id : drv.rationale_en}
                          </p>
                          {drv.references.length > 0 && (
                            <div className="mt-1 text-[10px] text-[var(--ink-muted)]">
                              {isId ? "Ref: " : "Ref: "}
                              {drv.references.join(" · ")}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5">
                          <div className="flex flex-col items-start gap-1">
                            {drv.live_reading && (
                              <span className="font-mono-num text-[10px] text-[var(--ink-secondary)]">
                                {drv.live_reading}
                              </span>
                            )}
                            {drv.link_series && (
                              <button
                                type="button"
                                onClick={() => openSeriesProvenance(drv.link_series!)}
                                className="font-mono-num inline-flex min-h-6 cursor-pointer items-center rounded-[3px] border border-border bg-secondary px-2 py-0.5 text-[10px] text-[var(--accent-phi)] hover:border-[var(--accent-phi)]"
                              >
                                {drv.link_series}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </FunnelPanel>

      <FunnelPanel
        title={
          isId
            ? `Changelog Kalibrasi Empiris (${models.i075_changelog.issue_id ?? "I-075"} · Sebelum → Sesudah)`
            : `Empirical Calibration Changelog (${models.i075_changelog.issue_id ?? "I-075"} · Before → After)`
        }
        stage="AUDIT"
        beginnerSummary={
          isId ? models.i075_changelog.summary_id : models.i075_changelog.summary_en
        }
        headerRight={
          models.i075_changelog.commit && (
            <Badge variant="phi">
              commit {models.i075_changelog.commit} · {models.i075_changelog.date}
            </Badge>
          )
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                <th className="py-2 pr-3">{isId ? "Tindakan" : "Action"}</th>
                <th className="py-2 pr-3">Driver / Scope</th>
                <th className="py-2 pr-3">{isId ? "Sebelum → Sesudah" : "Before → After"}</th>
                <th className="py-2">{isId ? "Bukti Kuantitatif PIT" : "Quantitative PIT Basis"}</th>
              </tr>
            </thead>
            <tbody>
              {(models.i075_changelog.changes ?? []).map((item, idx) => (
                <tr key={`${item.driver_id}-${idx}`} className="border-b border-border/60 align-top last:border-0">
                  <td className="py-2 pr-3">
                    <Badge variant={changelogActionVariant(item.action)}>{item.action}</Badge>
                  </td>
                  <td className="py-2 pr-3">
                    <div className="font-mono-num font-semibold text-foreground">{item.driver_id}</div>
                    <div className="text-[11px] text-[var(--ink-muted)]">
                      {isId ? item.scope : (item.scope_en ?? item.scope)}
                    </div>
                  </td>
                  <td className="font-mono-num py-2 pr-3 text-[11px]">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="text-[var(--ink-muted)]">
                        {isId ? item.before : (item.before_en ?? item.before)}
                      </span>
                      <ArrowRight size={11} className="shrink-0 text-[var(--accent-phi)]" />
                      <span className="font-semibold text-foreground">
                        {isId ? item.after : (item.after_en ?? item.after)}
                      </span>
                    </div>
                  </td>
                  <td className="py-2 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                    {isId ? item.reason_id : item.reason_en}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </FunnelPanel>

      <FunnelPanel
        title={
          isId
            ? `Parameter & Ambang Konfigurasi Aktif (${models.yaml_parameters.length} Parameter YAML)`
            : `Live Configuration Parameters & Thresholds (${models.yaml_parameters.length} YAML Params)`
        }
        stage="RAW"
        beginnerSummary={
          isId
            ? "Seluruh ambang batas di bawah dibaca langsung dari config/params_signals.yaml dan config/params_block_c.yaml (bukan ditulis ulang manual). Setiap angka membawa label kejujuran kalibrasi: Tervalidasi Empiris, Prior Literatur, atau Placeholder Hari-1."
            : "All thresholds below are read directly from config/params_signals.yaml and config/params_block_c.yaml. Each carries an honest calibration tag: Empirically Validated, Literature Prior, or Day-1 Placeholder."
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
                value={paramQuery}
                onChange={(e) => setParamQuery(e.target.value)}
                placeholder={
                  isId
                    ? "Cari kunci parameter, file, atau referensi..."
                    : "Filter parameter key, file, or reference..."
                }
                className="h-8 pl-8 text-xs"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <SlidersHorizontal size={12} className="text-[var(--ink-muted)]" />
              {["ALL", "EMPIRICALLY_VALIDATED", "LITERATURE_PRIOR", "DAY1_PLACEHOLDER"].map((st) => (
                <Button
                  key={st}
                  size="xs"
                  variant={paramStatusFilter === st ? "default" : "secondary"}
                  onClick={() => setParamStatusFilter(st)}
                >
                  {st === "ALL" ? (isId ? "Semua" : "All") : paramStatusLabel(st, isId)}
                </Button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                  <th className="py-2 pr-3">{isId ? "Parameter" : "Parameter"}</th>
                  <th className="py-2 pr-3">{isId ? "Nilai Aktif" : "Live Value"}</th>
                  <th className="py-2 pr-3">{isId ? "Status Kalibrasi" : "Calibration Tag"}</th>
                  <th className="py-2">{isId ? "Alasan & Referensi" : "Rationale & Reference"}</th>
                </tr>
              </thead>
              <tbody>
                {filteredParams.map((p) => (
                  <tr key={p.key} className="border-b border-border/50 align-top last:border-0">
                    <td className="py-2 pr-3">
                      <div className="font-mono-num font-semibold text-foreground">{p.key}</div>
                      <div className="text-[10px] text-[var(--ink-muted)]">
                        {p.family} · {p.file}
                      </div>
                    </td>
                    <td className="font-mono-num py-2 pr-3 font-semibold text-[var(--accent-phi)]">
                      {String(p.value)}
                    </td>
                    <td className="py-2 pr-3">
                      <Badge variant={paramStatusVariant(p.status)}>
                        {paramStatusLabel(p.status, isId)}
                      </Badge>
                    </td>
                    <td className="py-2 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                      <div>{isId ? p.rationale_id : p.rationale_en}</div>
                      <div className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-muted)]">
                        {p.reference}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </FunnelPanel>
    </div>
  )
}
