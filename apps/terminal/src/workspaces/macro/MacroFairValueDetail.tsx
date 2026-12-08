import { ShieldWarning } from "@phosphor-icons/react"
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import type { ChartPalette } from "@/lib/chartPalette"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { GlossaryTerm } from "@/components/MicroGlossaryTerm"
import { Badge } from "@/components/ui/badge"

type Rec = Record<string, unknown>

export interface NormalizedFactorContrib {
  readonly factorKey: string
  readonly label: string
  readonly seriesRef: string | null
  readonly zScore: number | null
  readonly beta: number | null
  readonly contribution: number | null
  readonly contributionPct: number | null
  readonly contributionBp: number | null
}

export interface NormalizedFvHistoryPoint {
  readonly ts: string
  readonly actual: number | null
  readonly fairValue: number | null
  readonly residual: number | null
  readonly fairValueZ: number | null
}

export interface NormalizedAnchorModel {
  readonly anchor: string
  readonly alias: string
  readonly targetSource: string | null
  readonly isYield: boolean
  readonly status: string
  readonly asOf: string | null
  readonly actual: number | null
  readonly fairValue: number | null
  readonly mispricingPct: number | null
  readonly mispricingBp: number | null
  readonly fairValueZ: number | null
  readonly valuationState: string
  readonly regimeDecoupled: boolean
  readonly ecmGamma: number | null
  readonly ecmTGamma: number | null
  readonly ecmHalfLifeDays: number | null
  readonly ecmR2Oos: number | null
  readonly ecmNObs: number
  readonly decoupleReasons: readonly string[]
  readonly droppedFactors: readonly string[]
  readonly factorContributions: readonly NormalizedFactorContrib[]
  readonly history: readonly NormalizedFvHistoryPoint[]
}

export function fvAsRec(v: unknown): Rec | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : null
}

export function fvAsNum(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v
  if (typeof v === "string" && v.trim()) {
    const n = Number(v)
    if (Number.isFinite(n)) return n
  }
  return null
}

export function fvAsStr(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null
}

export function formatAnchorLevel(val: number | null, isYield: boolean, ref?: number | null): string {
  if (val === null) return "—"
  if (isYield) return `${val.toFixed(2)}%`
  const mag = Math.abs(ref ?? val)
  const digits = mag < 10 ? 4 : mag < 500 ? 2 : 1
  return val.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  })
}

export function extractCatalogSeriesId(raw: string | null): string | null {
  if (!raw) return null
  const matches = raw.match(/[A-Z0-9_]+:[A-Z0-9_]+/g)
  if (!matches) return null
  const nonPrice = matches.find((m) => !m.startsWith("PRICE:"))
  return nonPrice ?? matches[0] ?? null
}

export function humanizeDecoupleReason(code: string, isId: boolean): string {
  const up = code.toUpperCase()
  if (up === "SLOW_OR_NO_MEAN_REVERSION") {
    return isId ? "Mean-reversion terlalu lambat (HL > 138h)" : "Slow/No mean reversion (HL > 138d)"
  }
  if (up === "WEAK_ECM_TSTAT") {
    return isId
      ? "t-stat ECM lemah (> MacKinnon EG 5% CV -4.4185, k=4)"
      : "Weak ECM t-stat (> MacKinnon EG 5% CV -4.4185, k=4)"
  }
  if (up === "LOW_OOS_R2") {
    return isId ? "R² Out-of-Sample rendah (< 0.15)" : "Low Out-of-Sample R² (< 0.15)"
  }
  if (up === "INSUFFICIENT_ECM_HISTORY") {
    return isId ? "Histori ECM belum memadai" : "Insufficient ECM history"
  }
  return code
}

export function normalizeAnchorModel(key: string, raw: unknown): NormalizedAnchorModel | null {
  const r = fvAsRec(raw)
  if (!r) return null
  const ecm = fvAsRec(r.ecm)
  const isYield = (fvAsStr(r.targetTransform) ?? "") === "level_pct" || key === "DGS10"
  const rawContribs = Array.isArray(r.factorContributions) ? r.factorContributions : []
  const factorContributions: NormalizedFactorContrib[] = rawContribs
    .map((item) => {
      const f = fvAsRec(item)
      if (!f) return null
      return {
        factorKey: fvAsStr(f.factorKey) ?? "factor",
        label: fvAsStr(f.label) ?? fvAsStr(f.factorKey) ?? "Factor",
        seriesRef: fvAsStr(f.seriesRef),
        zScore: fvAsNum(f.zScore),
        beta: fvAsNum(f.beta),
        contribution: fvAsNum(f.contribution),
        contributionPct: fvAsNum(f.contributionPct),
        contributionBp: fvAsNum(f.contributionBp)
      }
    })
    .filter((x): x is NormalizedFactorContrib => x !== null)

  const rawHist = Array.isArray(r.history) ? r.history : []
  const history: NormalizedFvHistoryPoint[] = rawHist
    .map((pt) => {
      const h = fvAsRec(pt)
      if (!h) return null
      const ts = fvAsStr(h.ts)
      if (!ts) return null
      return {
        ts,
        actual: fvAsNum(h.actual),
        fairValue: fvAsNum(h.fairValue),
        residual: fvAsNum(h.residual),
        fairValueZ: fvAsNum(h.fairValueZ)
      }
    })
    .filter((x): x is NormalizedFvHistoryPoint => x !== null)

  return {
    anchor: fvAsStr(r.anchor) ?? key,
    alias: fvAsStr(r.alias) ?? key,
    targetSource: fvAsStr(r.targetSource),
    isYield,
    status: fvAsStr(r.status) ?? "unavailable",
    asOf: fvAsStr(r.asOf),
    actual: fvAsNum(r.actual),
    fairValue: fvAsNum(r.fairValue),
    mispricingPct: fvAsNum(r.mispricingPct),
    mispricingBp: fvAsNum(r.mispricingBp),
    fairValueZ: fvAsNum(r.fairValueZ),
    valuationState: fvAsStr(r.valuationState) ?? "UNAVAILABLE",
    regimeDecoupled: Boolean(r.regimeDecoupled ?? ecm?.regimeDecoupled),
    ecmGamma: fvAsNum(ecm?.gamma),
    ecmTGamma: fvAsNum(ecm?.tGamma),
    ecmHalfLifeDays: fvAsNum(ecm?.halfLifeDays),
    ecmR2Oos: fvAsNum(ecm?.r2Oos),
    ecmNObs: fvAsNum(ecm?.nObs ?? ecm?.sampleN) ?? 0,
    decoupleReasons: Array.isArray(ecm?.decoupleReasons) ? ecm.decoupleReasons.map(String) : [],
    droppedFactors: Array.isArray(r.droppedFactors) ? r.droppedFactors.map(String) : [],
    factorContributions,
    history
  }
}

interface MacroFairValueDetailProps {
  readonly model: NormalizedAnchorModel
  readonly palette: ChartPalette
  readonly isId: boolean
  readonly onOpenTarget: (model: NormalizedAnchorModel) => void
  readonly onOpenFactorRef: (seriesRef: string | null) => void
}

export function MacroFairValueDetail({
  model,
  palette,
  isId,
  onOpenTarget,
  onOpenFactorRef
}: MacroFairValueDetailProps) {
  const maxAbs = Math.max(
    ...model.factorContributions.map((f) =>
      Math.abs((model.isYield ? f.contributionBp : f.contributionPct) ?? 0)
    ),
    0.01
  )

  return (
    <div className="space-y-3 rounded-[6px] border border-border bg-secondary/25 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-num text-sm font-semibold text-foreground">
            {model.anchor}
            {model.alias !== model.anchor ? ` · ${model.alias}` : ""}
          </span>
          <Badge variant={model.regimeDecoupled ? "warn" : "phi"}>
            {model.regimeDecoupled ? "REGIME DECOUPLED" : model.valuationState}
          </Badge>
          {model.targetSource && (
            <button
              type="button"
              onClick={() => onOpenTarget(model)}
              className="font-mono-num cursor-pointer rounded-[3px] border border-border bg-card px-1.5 py-0.5 text-[10px] text-[var(--accent-phi)] hover:border-[var(--accent-phi)]"
            >
              {model.targetSource}
            </button>
          )}
        </div>
        <div className="font-mono-num flex flex-wrap items-center gap-2.5 text-[10px] text-[var(--ink-muted)]">
          <GlossaryTerm termKey="macro_fair_value_z" label="ECM" className="text-[10px]" />
          <span>γ = {model.ecmGamma !== null ? model.ecmGamma.toFixed(4) : "—"}</span>
          <span>t_γ = {model.ecmTGamma !== null ? model.ecmTGamma.toFixed(2) : "—"}</span>
          <span>
            HL = {model.ecmHalfLifeDays !== null ? `${model.ecmHalfLifeDays.toFixed(1)}d` : "—"}
          </span>
          <span>R² OOS = {model.ecmR2Oos !== null ? model.ecmR2Oos.toFixed(3) : "—"}</span>
          <span>N = {model.ecmNObs}</span>
        </div>
      </div>

      {model.regimeDecoupled && (
        <div className="flex items-start gap-2 rounded-[4px] border border-[var(--semantic-warn)]/40 bg-[var(--semantic-warn-soft)]/55 px-3 py-2 text-[11px] text-foreground">
          <ShieldWarning size={15} className="mt-0.5 shrink-0 text-[var(--semantic-warn)]" />
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="font-mono-num text-[10px] font-semibold text-[var(--semantic-warn)] uppercase">
              {isId ? (
                <>
                  Peringatan Regime Decoupling Struktural (<GlossaryTerm termKey="macro_fair_value_z" label="Gerbang ECM" className="text-[10px] text-[var(--semantic-warn)]" />)
                </>
              ) : (
                <>
                  Structural Regime Decoupling Alert (<GlossaryTerm termKey="macro_fair_value_z" label="ECM Gate" className="text-[10px] text-[var(--semantic-warn)]" />)
                </>
              )}
            </div>
            <p className="text-[var(--ink-secondary)]">
              {isId ? (
                <>
                  Residual model tidak lolos uji kointegrasi mean-reversion (misalnya pergeseran struktural seperti pembelian emas bank sentral pasca-2022 terhadap{" "}
                  <GlossaryTerm termKey="us10y_real" label="TIPS" />). Jangan gunakan Z-score ini untuk melawan tren struktural.
                </>
              ) : (
                <>
                  Model residuals fail mean-reversion cointegration checks (e.g. structural breaks like post-2022 central-bank Gold demand vs{" "}
                  <GlossaryTerm termKey="us10y_real" label="TIPS" />). Do not fade this Z-score against structural trends.
                </>
              )}
            </p>
            {model.decoupleReasons.length > 0 && (
              <div className="font-mono-num flex flex-wrap gap-1 pt-1">
                {model.decoupleReasons.map((rc) => (
                  <Badge key={rc} variant="warn" className="text-[9px]">
                    {humanizeDecoupleReason(rc, isId)}
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-2 lg:col-span-6">
          <div className="font-mono-num flex items-center justify-between text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
            <span>{isId ? "Kontribusi Faktor Utama (PIT Ridge)" : "Top Factor Contributions (PIT Ridge)"}</span>
            <span>{isId ? "Klik seri untuk audit" : "Click series to audit"}</span>
          </div>

          <div className="space-y-1.5">
            {model.factorContributions.map((fc) => {
              const val = model.isYield ? fc.contributionBp : fc.contributionPct
              const barPct = val !== null ? Math.min(100, (Math.abs(val) / maxAbs) * 100) : 0
              const valColor =
                val === null || val === 0
                  ? "var(--ink-muted)"
                  : val > 0
                    ? "var(--semantic-profit)"
                    : "var(--semantic-loss)"
              return (
                <div
                  key={fc.factorKey}
                  className="rounded-[4px] border border-border bg-card p-2 text-[11px]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate font-medium text-foreground">{fc.label}</span>
                      {fc.seriesRef && (
                        <button
                          type="button"
                          onClick={() => onOpenFactorRef(fc.seriesRef)}
                          className="font-mono-num cursor-pointer rounded-[3px] border border-border bg-secondary/70 px-1 text-[9px] text-[var(--accent-phi)] hover:border-[var(--accent-phi)]"
                        >
                          {extractCatalogSeriesId(fc.seriesRef) ?? fc.factorKey}
                        </button>
                      )}
                    </div>
                    <span
                      className="font-mono-num font-semibold"
                      style={{ color: valColor }}
                    >
                      {val !== null
                        ? `${val > 0 ? "+" : ""}${val.toFixed(model.isYield ? 1 : 2)}${model.isYield ? " bp" : "%"}`
                        : "—"}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-[2px] bg-secondary">
                      <div
                        className="h-full rounded-[2px]"
                        style={{
                          width: `${Math.max(barPct, 3)}%`,
                          background: valColor
                        }}
                      />
                    </div>
                    <span className="font-mono-num text-[9px] text-[var(--ink-muted)]">
                      z {fc.zScore !== null ? `${fc.zScore >= 0 ? "+" : ""}${fc.zScore.toFixed(2)}` : "—"} · β{" "}
                      {fc.beta !== null ? fc.beta.toFixed(3) : "—"}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>

          {model.droppedFactors.length > 0 && (
            <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
              {isId ? "Faktor dilewati (cakupan kurang):" : "Dropped factors (coverage):"}
              {" "}
              {model.droppedFactors.join(", ")}
            </div>
          )}
        </div>

        <div className="space-y-2 lg:col-span-6">
          <div className="font-mono-num flex items-center justify-between text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
            <span>{isId ? "Riwayat 90D Residual Fair-Value Z" : "90D Fair-Value Residual Z History"}</span>
            <span>±1.5σ</span>
          </div>

          {model.history.filter((h) => h.fairValueZ !== null).length >= 2 ? (
            <div className="h-52 w-full rounded-[4px] border border-border bg-card p-2">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={[...model.history]}
                  margin={{ top: 8, right: 10, left: 0, bottom: 2 }}
                >
                  <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="ts"
                    tickFormatter={(v: string) => (v.length >= 10 ? v.slice(5) : v)}
                    tick={{ fill: "var(--ink-muted)", fontSize: 9 }}
                    minTickGap={22}
                  />
                  <YAxis
                    width={36}
                    domain={["auto", "auto"]}
                    tickFormatter={(v: number) => `${v.toFixed(1)}σ`}
                    tick={{ fill: "var(--ink-muted)", fontSize: 9 }}
                  />
                  <Tooltip
                    cursor={RECHARTS_LINE_CURSOR}
                    content={
                      <ChartTooltip
                        valueFormatter={(val) => {
                          const n = typeof val === "number" ? val : Number(val)
                          return Number.isFinite(n) ? `${n >= 0 ? "+" : ""}${n.toFixed(2)}σ` : String(val)
                        }}
                      />
                    }
                  />
                  <ReferenceLine y={0} stroke="var(--border-strong)" />
                  <ReferenceLine y={1.5} stroke={palette.rose} strokeDasharray="3 3" strokeOpacity={0.75} />
                  <ReferenceLine y={-1.5} stroke={palette.emerald} strokeDasharray="3 3" strokeOpacity={0.75} />
                  <Line
                    type="monotone"
                    dataKey="fairValueZ"
                    name="Residual Z"
                    stroke={model.regimeDecoupled ? palette.amber : palette.gold}
                    strokeWidth={2}
                    dot={false}
                    connectNulls
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="hairline-subtle flex h-52 items-center justify-center rounded-[4px] text-xs text-[var(--ink-muted)]">
              {isId ? "Riwayat Z 90D belum tersedia." : "90D Residual Z history unavailable."}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
