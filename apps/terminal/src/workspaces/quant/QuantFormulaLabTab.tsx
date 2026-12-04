import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import { FloppyDisk, Play, Trash } from "@phosphor-icons/react"
import { QUANT_CORE_ASSETS } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi } from "@/lib/api"
import { formatNumber, formatSigned } from "@/lib/format"
import { cn } from "@/lib/utils"
import { RichMetricChart } from "@/components/RichMetricChart"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"

interface CuratedSpread {
  readonly id: string
  readonly labelId: string
  readonly labelEn: string
  readonly expression: string
  readonly targetSymbol: string
  readonly unitHintId: string
  readonly unitHintEn: string
}

const CURATED_SPREADS: readonly CuratedSpread[] = [
  {
    id: "gold_copper",
    labelId: "Gold / Copper",
    labelEn: "Gold / Copper",
    expression: "PRICE:XAUUSD / PRICE:HG1",
    targetSymbol: "ES1",
    unitHintId: "XAUUSD ($/oz) ÷ HG1 ($/lb) → Rasio siklikal defensif",
    unitHintEn: "XAUUSD ($/oz) ÷ HG1 ($/lb) → Defensive-to-cyclical ratio"
  },
  {
    id: "gold_silver",
    labelId: "Gold / Silver",
    labelEn: "Gold / Silver",
    expression: "PRICE:XAUUSD / PRICE:XAGUSD",
    targetSymbol: "XAUUSD",
    unitHintId: "XAUUSD ($/oz) ÷ XAGUSD ($/oz) → Rasio logam mulia",
    unitHintEn: "XAUUSD ($/oz) ÷ XAGUSD ($/oz) → Precious metals ratio"
  },
  {
    id: "curve_2s10s",
    labelId: "Kurva 2s10s",
    labelEn: "2s10s Curve",
    expression: "FRED:DGS10 - FRED:DGS2",
    targetSymbol: "ES1",
    unitHintId: "DGS10 (%) − DGS2 (%) → Slope kurva dalam persentase poin",
    unitHintEn: "DGS10 (%) − DGS2 (%) → Yield curve slope in percentage points"
  },
  {
    id: "net_liquidity",
    labelId: "Net Liquidity Fed",
    labelEn: "Net Liquidity",
    expression: "FRED:WALCL - FISCAL:TGA_DAILY - FRED:RRPONTSYD * 1000",
    targetSymbol: "BTCUSD",
    unitHintId: "WALCL ($M) − TGA ($M) − RRP ($B × 1000 → $M) = Net Liquidity ($M)",
    unitHintEn: "WALCL ($M) − TGA ($M) − RRP ($B × 1000 → $M) = Net Liquidity ($M)"
  },
  {
    id: "btc_nq1",
    labelId: "BTC / Nasdaq (NQ1)",
    labelEn: "BTC / NQ1",
    expression: "PRICE:BTCUSD / PRICE:NQ1",
    targetSymbol: "DXY",
    unitHintId: "BTCUSD ($) ÷ NQ1 (pts) → Kekuatan relatif kripto terhadap teknologi",
    unitHintEn: "BTCUSD ($) ÷ NQ1 (pts) → Crypto relative strength vs tech"
  }
]

export interface QuantFormulaLabTabProps {
  readonly isId: boolean
}

export function QuantFormulaLabTab({ isId }: QuantFormulaLabTabProps) {
  const { customFormulas, saveCustomFormula, deleteCustomFormula } = useTerminal()

  const [exprDraft, setExprDraft] = useState(CURATED_SPREADS[0]!.expression)
  const [exprApplied, setExprApplied] = useState(CURATED_SPREADS[0]!.expression)
  const [targetSymbolDraft, setTargetSymbolDraft] = useState<string>(CURATED_SPREADS[0]!.targetSymbol)
  const [targetSymbolApplied, setTargetSymbolApplied] = useState<string>(
    CURATED_SPREADS[0]!.targetSymbol
  )
  const [corrWindow, setCorrWindow] = useState(60)
  const [saveFormulaName, setSaveFormulaName] = useState("")

  const formulaQuery = useQuery({
    queryKey: ["watch", "quant", "formula", exprApplied, targetSymbolApplied, corrWindow],
    queryFn: ({ signal }) =>
      watchApi.quantFormula(
        {
          expression: exprApplied,
          targetSymbol: targetSymbolApplied === "NONE" ? null : targetSymbolApplied,
          corrWindow
        },
        signal
      ),
    enabled: Boolean(exprApplied.trim()),
    retry: false,
    staleTime: 60_000
  })

  const handleEvaluateFormula = () => {
    const clean = exprDraft.trim()
    if (!clean) return
    setExprApplied(clean)
    setTargetSymbolApplied(targetSymbolDraft)
  }

  const handleLoadSpread = (expr: string, targetSym?: string | null) => {
    setExprDraft(expr)
    setExprApplied(expr)
    const nextTarget = targetSym && targetSym.trim() ? targetSym.trim().toUpperCase() : "NONE"
    setTargetSymbolDraft(nextTarget)
    setTargetSymbolApplied(nextTarget)
  }

  const handleSaveFormula = () => {
    const cleanName = saveFormulaName.trim()
    const cleanExpr = exprDraft.trim()
    if (!cleanName || !cleanExpr) return
    saveCustomFormula(cleanName, cleanExpr, targetSymbolDraft === "NONE" ? null : targetSymbolDraft)
    setSaveFormulaName("")
  }

  return (
    <Card>
      <CardHeader>
        <div className="space-y-0.5">
          <CardTitle>
            {isId ? "Kalkulator Faktor & Spread Makro Kustom" : "Custom Macro Factor & Spread Builder"}
          </CardTitle>
          <CardDescription>
            {isId
              ? "Gabungkan seri harga dan makro dengan operator +, −, *, / serta fungsi zscore, roc, diff, ma, pctrank, corr."
              : "Combine price and macro series with +, −, *, / and transforms: zscore, roc, diff, ma, pctrank, corr."}
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono-num text-[10px] font-semibold text-[var(--ink-muted)] uppercase">
              {isId ? "Spread Kurasi:" : "Curated:"}
            </span>
            {CURATED_SPREADS.map((sp) => (
              <button
                key={sp.id}
                type="button"
                onClick={() => handleLoadSpread(sp.expression, sp.targetSymbol)}
                className={cn(
                  "font-mono-num cursor-pointer rounded-[4px] border px-2 py-1 text-[11px] transition-colors",
                  exprApplied === sp.expression
                    ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)] font-semibold text-[var(--accent-phi)]"
                    : "border-border bg-secondary/60 text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-foreground"
                )}
              >
                {isId ? sp.labelId : sp.labelEn}
              </button>
            ))}
          </div>
          <div className="font-mono-num text-[10px] text-[var(--ink-muted)]">
            {(() => {
              const matched = CURATED_SPREADS.find((sp) => sp.expression === exprDraft.trim())
              if (matched) return isId ? matched.unitHintId : matched.unitHintEn
              return isId
                ? "Satuan seri: WALCL ($M), TGA_DAILY ($M), RRPONTSYD ($B · kalikan 1000 untuk $M), DGS/DFII/T10YIE (%), PRICE ($ / pts)."
                : "Series units: WALCL ($M), TGA_DAILY ($M), RRPONTSYD ($B · multiply by 1000 for $M), DGS/DFII/T10YIE (%), PRICE ($ / pts)."
            })()}
          </div>
        </div>

        <div className="grid gap-2 md:grid-cols-12">
          <div className="md:col-span-6">
            <Input
              value={exprDraft}
              onChange={(e) => setExprDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleEvaluateFormula()
              }}
              placeholder="PRICE:XAUUSD / PRICE:HG1"
              className="font-mono-num h-9 text-xs"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={targetSymbolDraft}
              onChange={(e) => setTargetSymbolDraft(e.target.value)}
              aria-label={isId ? "Target korelasi aset" : "Target correlation asset"}
              className="font-mono-num h-9 w-full rounded-[4px] border border-border bg-secondary px-2 text-xs text-foreground"
            >
              <option value="NONE">{isId ? "Tanpa Target Korelasi" : "No Target Correlation"}</option>
              {QUANT_CORE_ASSETS.map((sym) => (
                <option key={sym} value={sym}>
                  {isId ? `Korelasi vs ${sym}` : `Correlate vs ${sym}`}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2 md:col-span-3">
            <select
              value={corrWindow}
              onChange={(e) => setCorrWindow(Number(e.target.value))}
              aria-label={isId ? "Jendela korelasi" : "Correlation window"}
              className="font-mono-num h-9 w-20 rounded-[4px] border border-border bg-secondary px-2 text-xs text-foreground"
            >
              {[30, 60, 120].map((w) => (
                <option key={w} value={w}>
                  {w}D
                </option>
              ))}
            </select>
            <Button variant="phi" className="h-9 flex-1" onClick={handleEvaluateFormula}>
              <Play size={13} />
              <span>{isId ? "Hitung" : "Run"}</span>
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-[5px] border border-border bg-secondary/25 px-3 py-2">
          <Input
            value={saveFormulaName}
            onChange={(e) => setSaveFormulaName(e.target.value)}
            placeholder={isId ? "Nama formula untuk disimpan..." : "Save formula as..."}
            className="h-8 max-w-xs text-xs"
          />
          <Button
            size="sm"
            variant="outline"
            disabled={!saveFormulaName.trim() || !exprDraft.trim()}
            onClick={handleSaveFormula}
          >
            <FloppyDisk size={13} />
            <span>{isId ? "Simpan ke Profil" : "Save Formula"}</span>
          </Button>
          {customFormulas.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {customFormulas.map((cf) => (
                <span
                  key={cf.id}
                  className="font-mono-num inline-flex items-center gap-1 rounded-[4px] border border-border bg-card py-0.5 pr-1 pl-2 text-[11px]"
                >
                  <button
                    type="button"
                    onClick={() => handleLoadSpread(cf.expression, cf.targetSymbol)}
                    className="cursor-pointer font-medium text-foreground hover:text-[var(--accent-phi)]"
                  >
                    {cf.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteCustomFormula(cf.id)}
                    aria-label={`Delete ${cf.name}`}
                    className="inline-flex size-5 cursor-pointer items-center justify-center rounded-[3px] text-[var(--ink-muted)] hover:bg-secondary hover:text-[var(--semantic-loss)]"
                  >
                    <Trash size={11} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {formulaQuery.isPending ? (
          <Skeleton className="h-80 w-full" />
        ) : formulaQuery.isError ? (
          <div className="rounded-[6px] border border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)] p-3 text-xs text-[var(--semantic-loss)]">
            {formulaQuery.error instanceof Error
              ? formulaQuery.error.message
              : isId
                ? "Ekspresi formula tidak dapat dievaluasi."
                : "Formula expression could not be evaluated."}
          </div>
        ) : formulaQuery.data ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  {isId ? "Terbaru" : "Latest"}
                </div>
                <div className="font-mono-num mt-1 text-base font-semibold text-foreground">
                  {formulaQuery.data.latest ? formatNumber(formulaQuery.data.latest.value, 3) : "—"}
                </div>
              </div>
              <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  Latest Z
                </div>
                <div className="font-mono-num mt-1 text-base font-semibold text-[var(--accent-phi)]">
                  {formulaQuery.data.stats.latestZ !== null
                    ? `${formatSigned(formulaQuery.data.stats.latestZ, 2)}σ`
                    : "—"}
                </div>
              </div>
              <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  Mean
                </div>
                <div className="font-mono-num mt-1 text-sm font-semibold text-foreground">
                  {formatNumber(formulaQuery.data.stats.mean, 3)}
                </div>
              </div>
              <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  Std Dev
                </div>
                <div className="font-mono-num mt-1 text-sm font-semibold text-foreground">
                  {formatNumber(formulaQuery.data.stats.std, 3)}
                </div>
              </div>
              <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  Min / Max
                </div>
                <div className="font-mono-num mt-1 text-xs font-semibold text-foreground">
                  {formatNumber(formulaQuery.data.stats.min, 2)} /{" "}
                  {formatNumber(formulaQuery.data.stats.max, 2)}
                </div>
              </div>
              <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                  {isId ? "Observasi" : "Points"}
                </div>
                <div className="font-mono-num mt-1 text-sm font-semibold text-foreground">
                  {formulaQuery.data.stats.count}
                </div>
              </div>
            </div>

            <RichMetricChart
              key={formulaQuery.data.expression}
              title={formulaQuery.data.expression}
              subtitle={
                isId
                  ? `Seri turunan dari ${formulaQuery.data.referencedSeries.join(", ")}`
                  : `Derived series from ${formulaQuery.data.referencedSeries.join(", ")}`
              }
              decimals={3}
              points={formulaQuery.data.points}
              defaultRange="1Y"
              bandMode="p20_p80"
              referenceZero
              height={280}
              className="border-0 p-0"
            />

            {formulaQuery.data.targetCorrelation && (
              <div className="space-y-2 rounded-[6px] border border-border bg-secondary/20 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-foreground">
                    {isId
                      ? `Korelasi Bergulir ${formulaQuery.data.targetCorrelation.window}D vs ${formulaQuery.data.targetCorrelation.targetSeriesId}`
                      : `${formulaQuery.data.targetCorrelation.window}D Rolling Correlation vs ${formulaQuery.data.targetCorrelation.targetSeriesId}`}
                  </div>
                  <div className="font-mono-num flex flex-wrap items-center gap-2 text-[11px]">
                    <Badge variant="phi">
                      {isId ? "Lag Terbaik" : "Best Lag"}:{" "}
                      {formulaQuery.data.targetCorrelation.bestLag.bestLag}D (ρ ={" "}
                      {formatSigned(formulaQuery.data.targetCorrelation.bestLag.bestCorr, 2)})
                    </Badge>
                  </div>
                </div>
                {formulaQuery.data.targetCorrelation.rolling.length > 1 ? (
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart
                        data={[...formulaQuery.data.targetCorrelation.rolling]}
                        margin={{ top: 6, right: 10, left: -8, bottom: 2 }}
                      >
                        <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                        <XAxis
                          dataKey="ts"
                          tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                          minTickGap={28}
                        />
                        <YAxis
                          domain={[-1, 1]}
                          ticks={[-1, -0.5, 0, 0.5, 1]}
                          tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                        />
                        <Tooltip
                          content={
                            <ChartTooltip
                              valueFormatter={(v) =>
                                typeof v === "number" ? formatSigned(v, 3) : String(v)
                              }
                            />
                          }
                          cursor={RECHARTS_LINE_CURSOR}
                        />
                        <ReferenceLine y={0} stroke="var(--border-strong)" strokeDasharray="3 3" />
                        <Line
                          type="monotone"
                          dataKey="value"
                          name={`Corr ${formulaQuery.data.targetCorrelation.window}D`}
                          stroke="var(--accent-phi)"
                          strokeWidth={1.8}
                          dot={false}
                          isAnimationActive={false}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="py-4 text-center text-xs text-[var(--ink-muted)]">
                    {isId
                      ? "Observasi tumpang tindih belum cukup untuk grafik korelasi."
                      : "Insufficient overlapping observations for correlation chart."}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}
