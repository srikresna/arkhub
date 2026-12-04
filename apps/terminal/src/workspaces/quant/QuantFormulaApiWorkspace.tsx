import { useMemo, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts"
import {
  ArrowSquareOut,
  Check,
  Code,
  Copy,
  DownloadSimple,
  FloppyDisk,
  GitDiff,
  Key,
  Play,
  Plus,
  TerminalWindow,
  Trash
} from "@phosphor-icons/react"
import { QUANT_CORE_ASSETS } from "@phark/shared"
import { useTerminal } from "@/context/TerminalContext"
import { watchApi, type QuantV1PitResponse } from "@/lib/api"
import { formatNumber, formatSigned, formatTimestamp } from "@/lib/format"
import { buildWikiUrl } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { RichMetricChart } from "@/components/RichMetricChart"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

interface CuratedSpread {
  readonly id: string
  readonly labelId: string
  readonly labelEn: string
  readonly expression: string
  readonly targetSymbol: string
}

const CURATED_SPREADS: readonly CuratedSpread[] = [
  {
    id: "gold_copper",
    labelId: "Gold / Copper",
    labelEn: "Gold / Copper",
    expression: "PRICE:XAUUSD / PRICE:HG1",
    targetSymbol: "ES1"
  },
  {
    id: "gold_silver",
    labelId: "Gold / Silver",
    labelEn: "Gold / Silver",
    expression: "PRICE:XAUUSD / PRICE:XAGUSD",
    targetSymbol: "XAUUSD"
  },
  {
    id: "curve_2s10s",
    labelId: "Kurva 2s10s",
    labelEn: "2s10s Curve",
    expression: "FRED:DGS10 - FRED:DGS2",
    targetSymbol: "ES1"
  },
  {
    id: "net_liquidity",
    labelId: "Net Liquidity Fed",
    labelEn: "Net Liquidity",
    expression: "FRED:WALCL - FISCAL:TGA_DAILY - FRED:RRPONTSYD",
    targetSymbol: "BTCUSD"
  },
  {
    id: "btc_nq1",
    labelId: "BTC / Nasdaq (NQ1)",
    labelEn: "BTC / NQ1",
    expression: "PRICE:BTCUSD / PRICE:NQ1",
    targetSymbol: "DXY"
  }
]

const DEFAULT_ALFRED_SERIES: readonly { readonly id: string; readonly label: string }[] = [
  { id: "FRED:PCEPILFE", label: "Core PCE Price Index" },
  { id: "FRED:CFNAIMA3", label: "Chicago Fed CFNAI (MA3)" },
  { id: "FRED:PAYEMS", label: "Nonfarm Payrolls" },
  { id: "FRED:INDPRO", label: "Industrial Production" },
  { id: "FRED:RSAFS", label: "Advance Retail Sales" },
  { id: "FRED:UNRATE", label: "US Unemployment Rate" },
  { id: "FRED:CPIAUCSL", label: "CPI All Urban Consumers" }
]

const EXPORT_PRESETS: readonly { readonly label: string; readonly ids: readonly string[] }[] = [
  {
    label: "Macro Core",
    ids: ["FRED:DFII10", "FRED:DGS2", "FRED:DGS10", "FRED:T10YIE", "FRED:BAMLH0A0HYM2", "FRED:VIXCLS"]
  },
  {
    label: "14 Asset Prices",
    ids: QUANT_CORE_ASSETS.map((s) => `PRICE:${s}`)
  },
  {
    label: "PIT Signals",
    ids: [
      "SIGNAL:REGIME_SCORE",
      "SIGNAL:PILLAR_A",
      "SIGNAL:PILLAR_B",
      "SIGNAL:PILLAR_C",
      "SIGNAL:PILLAR_D",
      "SIGNAL:PILLAR_E",
      "SIGNAL:PILLAR_F"
    ]
  }
]

function parseCsvIds(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    )
  ).slice(0, 50)
}

export function QuantFormulaApiWorkspace() {
  const {
    locale,
    timezone,
    customFormulas,
    saveCustomFormula,
    deleteCustomFormula
  } = useTerminal()
  const isId = locale === "id"
  const queryClient = useQueryClient()

  const [activeTab, setActiveTab] = useState("formula")

  const [exprDraft, setExprDraft] = useState(CURATED_SPREADS[0]!.expression)
  const [exprApplied, setExprApplied] = useState(CURATED_SPREADS[0]!.expression)
  const [targetSymbolDraft, setTargetSymbolDraft] = useState<string>(CURATED_SPREADS[0]!.targetSymbol)
  const [targetSymbolApplied, setTargetSymbolApplied] = useState<string>(
    CURATED_SPREADS[0]!.targetSymbol
  )
  const [corrWindow, setCorrWindow] = useState(60)
  const [saveFormulaName, setSaveFormulaName] = useState("")

  const [selectedRevisionSeries, setSelectedRevisionSeries] = useState("FRED:PCEPILFE")

  const [tokenName, setTokenName] = useState("")
  const [newlyCreatedToken, setNewlyCreatedToken] = useState<string | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [copyFeedback, setCopyFeedback] = useState<{
    readonly ok: boolean
    readonly message: string
  } | null>(null)

  const [exportIdsRaw, setExportIdsRaw] = useState(
    "FRED:DFII10,FRED:DGS2,FRED:DGS10,PRICE:XAUUSD,PRICE:ES1,SIGNAL:REGIME_SCORE"
  )
  const [exportVintage, setExportVintage] = useState<"realtime" | "first">("realtime")
  const [exportFrom, setExportFrom] = useState("")
  const [exportTo, setExportTo] = useState("")
  const [exportBusy, setExportBusy] = useState<string | null>(null)
  const [exportError, setExportError] = useState<string | null>(null)

  const [pitAsOf, setPitAsOf] = useState("2024-06-30")
  const [pitIdsRaw, setPitIdsRaw] = useState("FRED:PCEPILFE,FRED:PAYEMS,FRED:DFII10,PRICE:XAUUSD")
  const [pitResult, setPitResult] = useState<QuantV1PitResponse | null>(null)
  const [pitError, setPitError] = useState<string | null>(null)

  const workbenchQuery = useQuery({
    queryKey: ["watch", "quant", "workbench"],
    queryFn: watchApi.quantWorkbench,
    staleTime: 120_000
  })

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

  const revisionsQuery = useQuery({
    queryKey: ["watch", "quant", "revisions", selectedRevisionSeries],
    queryFn: ({ signal }) => watchApi.quantRevisions(selectedRevisionSeries, signal),
    enabled: activeTab === "revisions" && Boolean(selectedRevisionSeries),
    staleTime: 120_000
  })

  const tokensQuery = useQuery({
    queryKey: ["watch", "quant", "tokens"],
    queryFn: watchApi.quantTokens,
    enabled: activeTab === "api",
    staleTime: 30_000
  })

  const createTokenMut = useMutation({
    mutationFn: (name: string) => watchApi.createQuantToken({ name, scopes: ["quant:read"] }),
    onSuccess: (res) => {
      setNewlyCreatedToken(res.token)
      setTokenName("")
      void queryClient.invalidateQueries({ queryKey: ["watch", "quant", "tokens"] })
    }
  })

  const revokeTokenMut = useMutation({
    mutationFn: (id: string) => watchApi.revokeQuantToken(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["watch", "quant", "tokens"] })
    }
  })

  const pitMut = useMutation({
    mutationFn: () =>
      watchApi.quantV1Pit({
        asOf: pitAsOf.trim(),
        ids: parseCsvIds(pitIdsRaw)
      }),
    onSuccess: (res) => {
      setPitError(null)
      setPitResult(res)
    },
    onError: (err) => {
      setPitResult(null)
      setPitError(err instanceof Error ? err.message : "PIT query failed")
    }
  })

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      setCopyFeedback({
        ok: true,
        message: isId ? "Tersalin ke clipboard." : "Copied to clipboard."
      })
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000)
      window.setTimeout(() => setCopyFeedback(null), 2600)
    } catch {
      setCopyFeedback({
        ok: false,
        message: isId
          ? "Gagal menyalin otomatis. Salin teks secara manual dari kolom di bawah."
          : "Clipboard permission blocked. Please copy the text manually."
      })
      window.setTimeout(() => setCopyFeedback(null), 3600)
    }
  }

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

  const handleDownloadExport = async (format: "csv" | "jsonl" | "parquet") => {
    const ids = parseCsvIds(exportIdsRaw)
    if (ids.length === 0) {
      setExportError(isId ? "Masukkan minimal 1 series ID." : "Enter at least 1 series ID.")
      return
    }
    setExportError(null)
    setExportBusy(format)
    try {
      const url = watchApi.buildQuantExportUrl({
        ids,
        format,
        from: exportFrom.trim() || undefined,
        to: exportTo.trim() || undefined,
        vintage: exportVintage
      })
      const res = await fetch(url, { credentials: "include" })
      if (!res.ok) {
        let msg = `HTTP ${res.status}`
        try {
          const body = (await res.json()) as { error?: string }
          if (body.error) msg = body.error
        } catch {
        }
        throw new Error(msg)
      }
      const blob = await res.blob()
      const objUrl = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = objUrl
      a.download = `phark-quant-export.${format}`
      a.click()
      URL.revokeObjectURL(objUrl)
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "Export failed")
    } finally {
      setExportBusy(null)
    }
  }

  const alfredSummaryList = workbenchQuery.data?.alfredRevisions?.series ?? []

  const revisionChartRows = useMemo(() => {
    const pts = revisionsQuery.data?.points ?? []
    return pts.slice(-160).map((p) => ({
      ts: p.ts.slice(0, 10),
      first: p.first,
      realtime: p.realtime,
      revision: p.revision
    }))
  }, [revisionsQuery.data])

  const revisionTableRows = useMemo(() => {
    const pts = revisionsQuery.data?.points ?? []
    return [...pts].filter((p) => p.first !== null || p.realtime !== null).reverse().slice(0, 30)
  }, [revisionsQuery.data])

  const apiOrigin =
    typeof window !== "undefined" ? window.location.origin : "https://watch.srikresna.tech"

  const pythonSnippet = useMemo(() => {
    const sampleIds = parseCsvIds(exportIdsRaw).slice(0, 5).join(",") || "FRED:DFII10,PRICE:XAUUSD"
    const tokenPlaceholder = newlyCreatedToken ?? "phark_q_YOUR_TOKEN_HERE"
    return `import io
import requests
import polars as pl

BASE_URL = "${apiOrigin}"
HEADERS = {"Authorization": "Bearer ${tokenPlaceholder}"}

resp = requests.get(
    f"{BASE_URL}/api/quant/v1/export",
    params={"ids": "${sampleIds}", "format": "parquet", "vintage": "${exportVintage}"},
    headers=HEADERS,
    timeout=30,
)
resp.raise_for_status()
df = pl.read_parquet(io.BytesIO(resp.content))
print(df.head())

pit = requests.get(
    f"{BASE_URL}/api/quant/v1/pit",
    params={"as_of": "${pitAsOf}", "ids": "${sampleIds}"},
    headers=HEADERS,
    timeout=30,
).json()
print("PIT as_of:", pit["asOf"], list(pit["series"].keys()))`
  }, [apiOrigin, exportIdsRaw, exportVintage, newlyCreatedToken, pitAsOf])

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-foreground sm:text-lg">
              {isId
                ? "Pembuat Formula, Revisi ALFRED & Quant API"
                : "Formula Builder, ALFRED Revisions & Quant API"}
            </h2>
            <Badge variant="phi">PRO LAB</Badge>
          </div>
          <p className="text-xs text-[var(--ink-secondary)]">
            {isId
              ? "Racik rasio atau spread makro kustom, audit bias revisi data rilis awal vs aktual, serta tarik data historis PIT penuh ke Python/Parquet."
              : "Build custom macro ratios and spreads, audit first-print vs realtime data revisions, and pull full point-in-time datasets via Parquet or Quant API."}
          </p>
        </div>
        <a
          href={buildWikiUrl("/quant/formula-api-alerts/", locale)}
          target="_blank"
          rel="noreferrer"
          className="font-mono-num inline-flex items-center gap-1 rounded-[4px] border border-border bg-secondary/45 px-2.5 py-1 text-[11px] font-medium text-[var(--accent-phi)] transition-colors hover:border-[var(--accent-phi)]"
        >
          <span>{isId ? "Pelajari di Wiki" : "Learn Methodology"}</span>
          <ArrowSquareOut size={12} aria-hidden="true" />
        </a>
      </div>

      {copyFeedback && (
        <div
          role="status"
          aria-live="polite"
          className={cn(
            "fixed right-4 bottom-4 z-50 rounded-[6px] border px-3 py-2 text-xs shadow-md",
            copyFeedback.ok
              ? "border-[var(--semantic-profit)]/45 bg-card text-[var(--semantic-profit)]"
              : "border-[var(--semantic-warn)]/45 bg-card text-[var(--semantic-warn)]"
          )}
        >
          {copyFeedback.message}
        </div>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="w-full flex-wrap justify-start">
          <TabsTrigger value="formula" className="gap-1.5">
            <Play size={13} />
            <span>{isId ? "Pembuat Formula & Spread" : "Formula & Spread Builder"}</span>
          </TabsTrigger>
          <TabsTrigger value="revisions" className="gap-1.5">
            <GitDiff size={13} />
            <span>{isId ? "Revisi Data ALFRED" : "ALFRED Revision Workbench"}</span>
          </TabsTrigger>
          <TabsTrigger value="api" className="gap-1.5">
            <TerminalWindow size={13} />
            <span>{isId ? "Quant API & Ekspor Parquet" : "Quant API & Parquet Export"}</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="formula" className="space-y-4">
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
                        className="font-mono-num inline-flex items-center gap-1 rounded-[4px] border border-border bg-card pl-2 pr-1 py-0.5 text-[11px]"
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
        </TabsContent>

        <TabsContent value="revisions" className="space-y-4">
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {(alfredSummaryList.length > 0
              ? alfredSummaryList
              : DEFAULT_ALFRED_SERIES.map((s) => ({
                  seriesId: s.id,
                  name: s.label,
                  nPaired: 0,
                  revisionRatePct: 0,
                  meanBias: null,
                  mae: null,
                  maxAbsRevision: null,
                  latestDelta: null
                }))
            ).map((item) => {
              const active = selectedRevisionSeries === item.seriesId
              return (
                <button
                  key={item.seriesId}
                  type="button"
                  onClick={() => setSelectedRevisionSeries(item.seriesId)}
                  className={cn(
                    "cursor-pointer rounded-[6px] border p-3 text-left transition-colors",
                    active
                      ? "border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]/35"
                      : "border-border bg-card hover:border-[var(--border-strong)]"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-[10px] font-semibold text-[var(--accent-phi)]">
                      {item.seriesId}
                    </span>
                    <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                      {item.nPaired > 0 ? `${item.revisionRatePct}% rev` : ""}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-xs font-semibold text-foreground">
                    {item.name}
                  </div>
                  <div className="font-mono-num mt-2 flex items-center justify-between gap-2 text-[10px] text-[var(--ink-secondary)]">
                    <span>Bias {formatSigned(item.meanBias, 3)}</span>
                    <span>MAE {formatNumber(item.mae, 3)}</span>
                    <span>Δ {formatSigned(item.latestDelta, 3)}</span>
                  </div>
                </button>
              )
            })}
          </div>

          <Card>
            <CardHeader>
              <div className="space-y-0.5">
                <CardTitle>
                  {revisionsQuery.data?.meta?.name ?? selectedRevisionSeries} ·{" "}
                  {isId ? "Rilis Awal vs Aktual (ALFRED)" : "First Print vs Realtime (ALFRED)"}
                </CardTitle>
                <CardDescription>
                  {isId
                    ? "Membandingkan angka rilis pertama yang dilihat pasar saat itu dengan angka revisi terkini untuk mendeteksi bias revisi."
                    : "Compares initial market-moving prints against current revised series to quantify systematic revision bias."}
                </CardDescription>
              </div>
              <Badge variant="phi">{selectedRevisionSeries}</Badge>
            </CardHeader>

            <CardContent className="space-y-4">
              {revisionsQuery.isPending ? (
                <Skeleton className="h-72 w-full" />
              ) : revisionsQuery.isError || !revisionsQuery.data ? (
                <div className="rounded-[6px] border border-dashed border-border bg-secondary/35 p-6 text-center text-xs text-[var(--ink-muted)]">
                  {isId
                    ? "Data revisi vintage tidak tersedia untuk seri ini."
                    : "Vintage revision data is unavailable for this series."}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                    <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                      <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                        {isId ? "Pasangan Vintage" : "Paired Prints"}
                      </div>
                      <div className="font-mono-num mt-1 text-base font-semibold text-foreground">
                        {revisionsQuery.data.stats.pairedCount}
                      </div>
                    </div>
                    <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                      <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                        Mean Bias
                      </div>
                      <div
                        className="font-mono-num mt-1 text-base font-semibold"
                        style={{
                          color:
                            (revisionsQuery.data.stats.meanBias ?? 0) >= 0
                              ? "var(--semantic-profit)"
                              : "var(--semantic-loss)"
                        }}
                      >
                        {formatSigned(revisionsQuery.data.stats.meanBias, 4)}
                      </div>
                    </div>
                    <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                      <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                        MAE
                      </div>
                      <div className="font-mono-num mt-1 text-base font-semibold text-foreground">
                        {formatNumber(revisionsQuery.data.stats.mae, 4)}
                      </div>
                    </div>
                    <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                      <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                        RMSE
                      </div>
                      <div className="font-mono-num mt-1 text-base font-semibold text-foreground">
                        {formatNumber(revisionsQuery.data.stats.rmse, 4)}
                      </div>
                    </div>
                    <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                      <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                        Max |Rev|
                      </div>
                      <div className="font-mono-num mt-1 text-base font-semibold text-[var(--semantic-warn)]">
                        {formatNumber(revisionsQuery.data.stats.maxAbsRevision, 4)}
                      </div>
                    </div>
                    <div className="rounded-[5px] border border-border bg-secondary/35 p-2.5">
                      <div className="font-mono-num text-[10px] text-[var(--ink-muted)] uppercase">
                        {isId ? "Revisi Terbaru" : "Latest Delta"}
                      </div>
                      <div className="font-mono-num mt-1 text-base font-semibold text-foreground">
                        {formatSigned(revisionsQuery.data.stats.latestRevision, 4)}
                      </div>
                    </div>
                  </div>

                  {revisionChartRows.length > 1 && (
                    <div className="grid gap-4 lg:grid-cols-12">
                      <div className="space-y-1.5 rounded-[6px] border border-border bg-card p-3 lg:col-span-7">
                        <div className="text-xs font-semibold text-foreground">
                          {isId ? "Overlay Rilis Pertama vs Data Terkini" : "First Print vs Realtime Overlay"}
                        </div>
                        <div className="h-60 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <ComposedChart data={revisionChartRows} margin={{ top: 8, right: 10, left: 0, bottom: 2 }}>
                              <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                              <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={26} />
                              <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={52} domain={["auto", "auto"]} />
                              <Tooltip content={<ChartTooltip />} cursor={RECHARTS_LINE_CURSOR} />
                              <Line
                                type="monotone"
                                dataKey="first"
                                name={isId ? "Rilis Awal (First)" : "First Print"}
                                stroke="#60a5fa"
                                strokeWidth={1.6}
                                strokeDasharray="4 2"
                                dot={false}
                                connectNulls
                                isAnimationActive={false}
                              />
                              <Line
                                type="monotone"
                                dataKey="realtime"
                                name={isId ? "Terkini (Realtime)" : "Realtime"}
                                stroke="var(--accent-phi)"
                                strokeWidth={2}
                                dot={false}
                                connectNulls
                                isAnimationActive={false}
                              />
                            </ComposedChart>
                          </ResponsiveContainer>
                        </div>
                      </div>

                      <div className="space-y-1.5 rounded-[6px] border border-border bg-card p-3 lg:col-span-5">
                        <div className="text-xs font-semibold text-foreground">
                          {isId ? "Delta Revisi (Realtime − First)" : "Revision Delta (Realtime − First)"}
                        </div>
                        <div className="h-60 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <ComposedChart data={revisionChartRows} margin={{ top: 8, right: 10, left: 0, bottom: 2 }}>
                              <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                              <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={26} />
                              <YAxis tick={{ fill: "var(--ink-muted)", fontSize: 10 }} width={46} />
                              <Tooltip
                                content={
                                  <ChartTooltip
                                    valueFormatter={(v) =>
                                      typeof v === "number" ? formatSigned(v, 4) : String(v)
                                    }
                                  />
                                }
                                cursor={RECHARTS_LINE_CURSOR}
                              />
                              <ReferenceLine y={0} stroke="var(--border-strong)" />
                              <Bar dataKey="revision" name={isId ? "Revisi" : "Revision"} isAnimationActive={false}>
                                {revisionChartRows.map((r) => (
                                  <Cell
                                    key={r.ts}
                                    fill={
                                      (r.revision ?? 0) >= 0
                                        ? "var(--semantic-profit)"
                                        : "var(--semantic-loss)"
                                    }
                                  />
                                ))}
                              </Bar>
                            </ComposedChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="overflow-x-auto rounded-[6px] border border-border">
                    <table className="w-full min-w-[600px] border-collapse text-xs">
                      <thead>
                        <tr className="font-mono-num border-b border-border bg-secondary/45 text-[10px] text-[var(--ink-muted)] uppercase">
                          <th className="px-3 py-2 text-left">{isId ? "Periode" : "Observation"}</th>
                          <th className="px-2 py-2 text-left">{isId ? "Tanggal Rilis" : "Release Date"}</th>
                          <th className="px-2 py-2 text-right">{isId ? "Rilis Awal" : "First Print"}</th>
                          <th className="px-2 py-2 text-right">{isId ? "Terkini" : "Realtime"}</th>
                          <th className="px-3 py-2 text-right">{isId ? "Delta Revisi" : "Revision Δ"}</th>
                        </tr>
                      </thead>
                      <tbody className="font-mono-num divide-y divide-border/60 text-[11px]">
                        {revisionTableRows.map((row) => (
                          <tr key={row.ts} className="hover:bg-secondary/35">
                            <td className="px-3 py-1.5 font-medium text-foreground">
                              {row.ts.slice(0, 10)}
                            </td>
                            <td className="px-2 py-1.5 text-[var(--ink-secondary)]">
                              {row.releaseTs ? row.releaseTs.slice(0, 10) : "—"}
                            </td>
                            <td className="px-2 py-1.5 text-right text-[var(--ink-secondary)]">
                              {row.first !== null ? formatNumber(row.first, 4) : "—"}
                            </td>
                            <td className="px-2 py-1.5 text-right font-medium text-foreground">
                              {row.realtime !== null ? formatNumber(row.realtime, 4) : "—"}
                            </td>
                            <td
                              className="px-3 py-1.5 text-right font-semibold"
                              style={{
                                color:
                                  row.revision !== null
                                    ? row.revision > 0
                                      ? "var(--semantic-profit)"
                                      : row.revision < 0
                                        ? "var(--semantic-loss)"
                                        : "var(--ink-muted)"
                                    : "var(--ink-muted)"
                              }}
                            >
                              {row.revision !== null ? formatSigned(row.revision, 4) : "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="api" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-12">
            <Card className="lg:col-span-6">
              <CardHeader>
                <div className="space-y-0.5">
                  <CardTitle className="flex items-center gap-2">
                    <Key size={16} className="text-[var(--accent-phi)]" />
                    <span>{isId ? "Token Akses Quant API (Read-Only)" : "Quant API Tokens (Read-Only)"}</span>
                  </CardTitle>
                  <CardDescription>
                    {isId
                      ? "Buat Bearer token (phark_q_...) untuk akses terprogram ke /api/quant/v1/* dari Python, Polars, atau notebook riset."
                      : "Issue scoped read-only Bearer tokens (phark_q_...) for /api/quant/v1/* access from Python, Polars, or research notebooks."}
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2">
                  <Input
                    value={tokenName}
                    onChange={(e) => setTokenName(e.target.value)}
                    placeholder={isId ? "Nama token (mis. Laptop Riset)" : "Token label (e.g. Research Notebook)"}
                    className="h-9 text-xs"
                  />
                  <Button
                    variant="phi"
                    className="h-9"
                    disabled={!tokenName.trim() || createTokenMut.isPending}
                    onClick={() => createTokenMut.mutate(tokenName.trim())}
                  >
                    <Plus size={13} />
                    <span>{isId ? "Buat Token" : "Create"}</span>
                  </Button>
                </div>

                {newlyCreatedToken && (
                  <div className="space-y-2 rounded-[6px] border border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]/35 p-3">
                    <div className="text-xs font-semibold text-[var(--accent-phi)]">
                      {isId
                        ? "Salin token ini sekarang — hanya ditampilkan sekali!"
                        : "Copy this token now — it will only be displayed once!"}
                    </div>
                    <div className="flex items-center gap-2">
                      <code className="font-mono-num flex-1 overflow-x-auto rounded-[4px] border border-border bg-card px-2 py-1.5 text-[11px] text-foreground">
                        {newlyCreatedToken}
                      </code>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void copyText("new-token", newlyCreatedToken)}
                      >
                        {copiedKey === "new-token" ? <Check size={13} /> : <Copy size={13} />}
                        <span>{copiedKey === "new-token" ? (isId ? "Disalin" : "Copied") : "Copy"}</span>
                      </Button>
                    </div>
                  </div>
                )}

                {tokensQuery.isPending ? (
                  <Skeleton className="h-32 w-full" />
                ) : (
                  <div className="space-y-1.5">
                    {(tokensQuery.data?.tokens ?? []).length === 0 ? (
                      <div className="rounded-[5px] border border-dashed border-border bg-secondary/25 px-3 py-5 text-center text-xs text-[var(--ink-muted)]">
                        {isId ? "Belum ada token Quant API." : "No Quant API tokens issued yet."}
                      </div>
                    ) : (
                      (tokensQuery.data?.tokens ?? []).map((tok) => {
                        const isRevoked = Boolean(tok.revokedAt)
                        return (
                          <div
                            key={tok.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-[5px] border border-border bg-secondary/25 px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-foreground">{tok.name}</span>
                                <code className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                                  {tok.prefix}...
                                </code>
                                <Badge variant={isRevoked ? "loss" : "profit"}>
                                  {isRevoked ? (isId ? "Dicabut" : "Revoked") : "Active"}
                                </Badge>
                              </div>
                              <div className="font-mono-num mt-0.5 text-[10px] text-[var(--ink-muted)]">
                                {isId ? "Dibuat" : "Created"}: {formatTimestamp(tok.createdAt, timezone)}
                                {tok.lastUsedAt
                                  ? ` · ${isId ? "Terakhir dipakai" : "Last used"}: ${formatTimestamp(tok.lastUsedAt, timezone)}`
                                  : ""}
                              </div>
                            </div>
                            {!isRevoked && (
                              <Button
                                size="xs"
                                variant="destructive"
                                disabled={revokeTokenMut.isPending}
                                onClick={() => revokeTokenMut.mutate(tok.id)}
                              >
                                <Trash size={12} />
                                <span>{isId ? "Cabut" : "Revoke"}</span>
                              </Button>
                            )}
                          </div>
                        )
                      })
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-6">
              <CardHeader>
                <div className="space-y-0.5">
                  <CardTitle className="flex items-center gap-2">
                    <DownloadSimple size={16} className="text-[var(--accent-phi)]" />
                    <span>{isId ? "Ekspor Massal Histori Penuh" : "Full-History Bulk Data Export"}</span>
                  </CardTitle>
                  <CardDescription>
                    {isId
                      ? "Unduh hingga 50 seri sekaligus dalam format CSV, JSONL, atau Apache Parquet asli."
                      : "Download up to 50 series at once in CSV, JSONL, or genuine Apache Parquet format."}
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {EXPORT_PRESETS.map((pr) => (
                    <Button
                      key={pr.label}
                      size="xs"
                      variant="outline"
                      onClick={() => setExportIdsRaw(pr.ids.join(","))}
                    >
                      {pr.label}
                    </Button>
                  ))}
                </div>

                <textarea
                  value={exportIdsRaw}
                  onChange={(e) => setExportIdsRaw(e.target.value)}
                  rows={2}
                  className="font-mono-num w-full rounded-[4px] border border-border bg-secondary px-2.5 py-2 text-xs text-foreground"
                />

                <div className="grid gap-2 sm:grid-cols-3">
                  <select
                    value={exportVintage}
                    onChange={(e) => setExportVintage(e.target.value as "realtime" | "first")}
                    className="font-mono-num h-8 rounded-[4px] border border-border bg-secondary px-2 text-xs text-foreground"
                  >
                    <option value="realtime">vintage: realtime</option>
                    <option value="first">vintage: first</option>
                  </select>
                  <Input
                    type="date"
                    value={exportFrom}
                    onChange={(e) => setExportFrom(e.target.value)}
                    aria-label="From date"
                    className="font-mono-num h-8 text-xs"
                  />
                  <Input
                    type="date"
                    value={exportTo}
                    onChange={(e) => setExportTo(e.target.value)}
                    aria-label="To date"
                    className="font-mono-num h-8 text-xs"
                  />
                </div>

                {exportError && (
                  <div className="rounded-[4px] border border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)] px-2.5 py-1.5 text-xs text-[var(--semantic-loss)]">
                    {exportError}
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  {(["csv", "jsonl", "parquet"] as const).map((fmt) => (
                    <Button
                      key={fmt}
                      variant={fmt === "parquet" ? "phi" : "outline"}
                      size="sm"
                      disabled={exportBusy !== null}
                      onClick={() => void handleDownloadExport(fmt)}
                    >
                      <DownloadSimple size={13} />
                      <span>
                        {exportBusy === fmt
                          ? isId
                            ? "Mengunduh..."
                            : "Downloading..."
                          : fmt === "parquet"
                            ? "Apache Parquet (.parquet)"
                            : fmt.toUpperCase()}
                      </span>
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-12">
            <Card className="lg:col-span-6">
              <CardHeader>
                <div className="space-y-0.5">
                  <CardTitle>
                    {isId ? "Penguji Kueri Point-in-Time (?as_of)" : "Strict Point-in-Time Query Tester (?as_of)"}
                  </CardTitle>
                  <CardDescription>
                    {isId
                      ? "Uji /api/quant/v1/pit untuk melihat persis data yang tersedia pada tanggal tertentu tanpa look-ahead."
                      : "Test /api/quant/v1/pit to inspect exact known values on any historical cutoff with publication-lag enforcement."}
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid gap-2 sm:grid-cols-12">
                  <Input
                    type="date"
                    value={pitAsOf}
                    onChange={(e) => setPitAsOf(e.target.value)}
                    className="font-mono-num h-9 text-xs sm:col-span-4"
                  />
                  <Input
                    value={pitIdsRaw}
                    onChange={(e) => setPitIdsRaw(e.target.value)}
                    placeholder="FRED:PCEPILFE,FRED:DFII10"
                    className="font-mono-num h-9 text-xs sm:col-span-5"
                  />
                  <Button
                    variant="phi"
                    className="h-9 sm:col-span-3"
                    disabled={pitMut.isPending}
                    onClick={() => pitMut.mutate()}
                  >
                    <Play size={13} />
                    <span>{pitMut.isPending ? "..." : "Query PIT"}</span>
                  </Button>
                </div>

                {pitError && (
                  <div className="rounded-[4px] border border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)] px-2.5 py-1.5 text-xs text-[var(--semantic-loss)]">
                    {pitError}
                  </div>
                )}

                {pitResult && (
                  <div className="overflow-x-auto rounded-[6px] border border-border">
                    <table className="w-full min-w-[460px] border-collapse text-xs">
                      <thead>
                        <tr className="font-mono-num border-b border-border bg-secondary/45 text-[10px] text-[var(--ink-muted)] uppercase">
                          <th className="px-2.5 py-1.5 text-left">Series ID</th>
                          <th className="px-2 py-1.5 text-right">Lag</th>
                          <th className="px-2 py-1.5 text-left">Latest Obs</th>
                          <th className="px-2 py-1.5 text-right">Value</th>
                          <th className="px-2.5 py-1.5 text-right">Vintage</th>
                        </tr>
                      </thead>
                      <tbody className="font-mono-num divide-y divide-border/60 text-[11px]">
                        {Object.entries(pitResult.series).map(([sid, entry]) => (
                          <tr key={sid}>
                            <td className="px-2.5 py-1.5 font-semibold text-foreground">{sid}</td>
                            <td className="px-2 py-1.5 text-right text-[var(--ink-muted)]">
                              {entry.publicationLagDays}D
                            </td>
                            <td className="px-2 py-1.5 text-[var(--ink-secondary)]">
                              {entry.latest ? entry.latest.ts.slice(0, 10) : "—"}
                            </td>
                            <td className="px-2 py-1.5 text-right font-semibold text-foreground">
                              {entry.latest ? formatNumber(entry.latest.value, 3) : "—"}
                            </td>
                            <td className="px-2.5 py-1.5 text-right">
                              <Badge variant={entry.latest?.vintage === "first" ? "phi" : "secondary"}>
                                {entry.latest?.vintage ?? "none"}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-6">
              <CardHeader>
                <div className="space-y-0.5">
                  <CardTitle className="flex items-center gap-2">
                    <Code size={16} className="text-[var(--accent-phi)]" />
                    <span>Python (polars / requests) Snippet</span>
                  </CardTitle>
                  <CardDescription>
                    {isId
                      ? "Salin potongan kode ini untuk memuat data Parquet dan kueri PIT langsung di notebook Python Anda."
                      : "Copy this snippet to load Apache Parquet exports and strict PIT snapshots directly in Python."}
                  </CardDescription>
                </div>
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => void copyText("python-snippet", pythonSnippet)}
                >
                  {copiedKey === "python-snippet" ? <Check size={12} /> : <Copy size={12} />}
                  <span>{copiedKey === "python-snippet" ? (isId ? "Disalin" : "Copied") : "Copy"}</span>
                </Button>
              </CardHeader>
              <CardContent>
                <pre className="font-mono-num overflow-x-auto rounded-[5px] border border-border bg-secondary/45 p-3 text-[11px] leading-relaxed text-foreground">
                  <code>{pythonSnippet}</code>
                </pre>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
