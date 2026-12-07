import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import type { CroMeucciPcaResult } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { formatNumber, formatSigned } from "@/lib/format"
import { Badge } from "@/components/ui/badge"

interface QuantCroPcaChartsProps {
  readonly pca: CroMeucciPcaResult
  readonly isId: boolean
}

const PC_BAR_COLORS_DARK = [
  "var(--accent-phi)",
  "#38bdf8",
  "#a78bfa",
  "#34d399",
  "#fbbf24"
] as const

const PC_BAR_COLORS_LIGHT = [
  "var(--accent-phi)",
  "#0284c7",
  "#6d28d9",
  "#047857",
  "#b45309"
] as const

export function QuantCroPcaCharts({ pca, isId }: QuantCroPcaChartsProps) {
  const { theme } = useTerminal()
  const barColors = theme === "light" ? PC_BAR_COLORS_LIGHT : PC_BAR_COLORS_DARK
  const topFactors = pca.factors.slice(0, 5)
  const chartData = topFactors.map((f, idx) => ({
    id: f.id,
    label: f.label,
    riskSharePct: Number(f.portfolioRiskSharePct.toFixed(2)),
    eigenSharePct: Number(f.eigenvalueSharePct.toFixed(2)),
    color:
      idx === 0 && f.portfolioRiskSharePct >= 65
        ? "var(--semantic-loss)"
        : (barColors[idx] ?? "var(--accent-phi)")
  }))

  if (topFactors.length === 0) {
    return (
      <div className="rounded-[5px] border border-border bg-secondary/25 p-4 text-center text-xs text-[var(--ink-muted)]">
        {isId
          ? "Tambahkan minimal 1 posisi aktif untuk menghitung dekomposisi faktor PCA Meucci (2009)."
          : "Open at least 1 active position to compute Meucci (2009) PCA factor decomposition."}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
      <div className="space-y-2 rounded-[5px] border border-border bg-secondary/25 p-3 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-mono-num text-[10px] font-semibold text-foreground uppercase">
            {isId
              ? "Porsi Varians Faktor Makro PC1 / PC2 / PC3 (% Risiko Buku)"
              : "PC1 / PC2 / PC3 Macro Factor Variance Share (% Book Risk)"}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <Badge variant="outline">
              {pca.observationDays}D / {pca.windowTargetDays}D
            </Badge>
            {pca.shrinkageApplied && (
              <Badge variant="warn">
                LW Shrink α={formatNumber(pca.shrinkageAlpha, 2)}
              </Badge>
            )}
          </div>
        </div>

        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 4 }}>
              <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="id"
                tick={{ fill: "var(--ink-muted)", fontSize: 11 }}
                axisLine={{ stroke: "var(--border-subtle)" }}
                tickLine={false}
              />
              <YAxis
                domain={[0, 100]}
                unit="%"
                tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <ReferenceLine
                y={65}
                stroke="var(--semantic-loss)"
                strokeDasharray="4 4"
                strokeOpacity={0.7}
              />
              <Tooltip
                cursor={{ fill: "var(--bg-subtle)", opacity: 0.35 }}
                contentStyle={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-strong)",
                  borderRadius: "6px",
                  fontSize: "11px",
                  color: "var(--ink-primary)"
                }}
                formatter={(value: unknown, name: unknown) => {
                  const num = typeof value === "number" ? value : Number(value ?? 0)
                  const label =
                    name === "riskSharePct"
                      ? isId
                        ? "Porsi Risiko Portofolio"
                        : "Portfolio Risk Share"
                      : isId
                        ? "Porsi Eigenvalue Korelasi"
                        : "Corr. Eigenvalue Share"
                  return [`${formatNumber(num, 1)}%`, label]
                }}
              />
              <Bar dataKey="riskSharePct" name="riskSharePct" radius={[3, 3, 0, 0]} maxBarSize={44}>
                {chartData.map((entry) => (
                  <Cell key={entry.id} fill={entry.color} />
                ))}
              </Bar>
              <Bar
                dataKey="eigenSharePct"
                name="eigenSharePct"
                fill="var(--ink-muted)"
                fillOpacity={0.35}
                radius={[3, 3, 0, 0]}
                maxBarSize={24}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="font-mono-num flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--ink-muted)]">
          <span>
            {isId
              ? "Garis putus merah = batas konsentrasi PC1 ≥ 65%."
              : "Dashed red line = 65% PC1 concentration alert threshold."}
          </span>
          <span>
            Ann. Vol:{" "}
            <strong className="text-foreground">
              {formatNumber(pca.portfolioAnnualizedVolPct, 1)}%
            </strong>{" "}
            · Cond# {formatNumber(pca.conditionNumber, 1)}
          </span>
        </div>
      </div>

      <div className="space-y-2 rounded-[5px] border border-border bg-secondary/25 p-3 lg:col-span-5">
        <div className="font-mono-num text-[10px] font-semibold text-foreground uppercase">
          {isId ? "Identifikasi Faktor Makro & Loadings" : "Macro Factor Labels & Top Loadings"}
        </div>
        <div className="space-y-2">
          {topFactors.slice(0, 3).map((factor, idx) => (
            <div
              key={factor.id}
              className="space-y-1 rounded-[4px] border border-border/80 bg-background/45 p-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5">
                  <Badge variant={idx === 0 && factor.portfolioRiskSharePct >= 65 ? "loss" : "phi"}>
                    {factor.id}
                  </Badge>
                  <span className="text-[11px] font-semibold text-foreground">{factor.label}</span>
                </div>
                <span className="font-mono-num text-[11px] font-semibold text-[var(--accent-phi)]">
                  {formatNumber(factor.portfolioRiskSharePct, 1)}%
                </span>
              </div>

              <div className="font-mono-num flex flex-wrap items-center gap-1.5 text-[10px] text-[var(--ink-secondary)]">
                {factor.primaryAnchor && factor.primaryAnchorCorr !== null && (
                  <span>
                    Anchor: <strong className="text-foreground">{factor.primaryAnchor}</strong> (ρ=
                    {formatSigned(factor.primaryAnchorCorr, 2)})
                  </span>
                )}
                <span className="text-[var(--ink-muted)]">
                  · λ={formatNumber(factor.eigenvalue, 2)} ({formatNumber(factor.eigenvalueSharePct, 0)}%)
                </span>
              </div>

              {factor.topLoadings.length > 0 && (
                <div className="flex flex-wrap items-center gap-1 pt-0.5">
                  {factor.topLoadings.slice(0, 4).map((item) => (
                    <Badge key={`${factor.id}-${item.symbol}`} variant="outline" className="text-[9px]">
                      {item.symbol} {formatSigned(item.loading, 2)}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
