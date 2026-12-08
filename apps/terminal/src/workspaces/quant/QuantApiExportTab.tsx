import { useEffect, useMemo, useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Check, Code, Copy, DownloadSimple, Key, Play, Plus, Trash } from "@phosphor-icons/react"
import type { WatchTimezone } from "@phark/shared"
import { watchApi, type QuantV1PitResponse } from "@/lib/api"
import { formatNumber, formatTimestamp } from "@/lib/format"
import { SeriesPickerAutocomplete } from "@/components/SeriesPickerAutocomplete"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { QUANT_EXPORT_PRESETS } from "./quantExportPresets"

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

export interface QuantApiExportTabProps {
  readonly isActive: boolean
  readonly isId: boolean
  readonly timezone: WatchTimezone
  readonly copiedKey: string | null
  readonly onCopyText: (key: string, text: string) => Promise<void>
}

export function QuantApiExportTab({
  isActive,
  isId,
  timezone,
  copiedKey,
  onCopyText
}: QuantApiExportTabProps) {
  const queryClient = useQueryClient()

  const [tokenName, setTokenName] = useState("")
  const [scopeRead, setScopeRead] = useState(true)
  const [scopeExport, setScopeExport] = useState(true)
  const [newlyCreatedToken, setNewlyCreatedToken] = useState<string | null>(null)
  const [tokenError, setTokenError] = useState<string | null>(null)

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
  const [pitLoading, setPitLoading] = useState(false)
  const [pitViewMode, setPitViewMode] = useState<"table" | "json">("table")
  const pitAbortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    return () => {
      pitAbortRef.current?.abort()
    }
  }, [])

  const tokensQuery = useQuery({
    queryKey: ["watch", "quant", "tokens"],
    queryFn: watchApi.quantTokens,
    enabled: isActive,
    staleTime: 30_000
  })

  const selectedScopes = useMemo(() => {
    const out: string[] = []
    if (scopeRead) out.push("quant:read")
    if (scopeExport) out.push("quant:export")
    return out
  }, [scopeRead, scopeExport])

  const createTokenMut = useMutation({
    mutationFn: (payload: { readonly name: string; readonly scopes: readonly string[] }) =>
      watchApi.createQuantToken({
        name: payload.name,
        scopes: payload.scopes.length > 0 ? payload.scopes : ["quant:read", "quant:export"]
      }),
    onSuccess: (res) => {
      setTokenError(null)
      setNewlyCreatedToken(res.token)
      setTokenName("")
      void queryClient.invalidateQueries({ queryKey: ["watch", "quant", "tokens"] })
    },
    onError: (err) =>
      setTokenError(err instanceof Error ? err.message : isId ? "Gagal membuat token API." : "Failed to create API token.")
  })

  const revokeTokenMut = useMutation({
    mutationFn: (id: string) => watchApi.revokeQuantToken(id),
    onSuccess: () => {
      setTokenError(null)
      void queryClient.invalidateQueries({ queryKey: ["watch", "quant", "tokens"] })
    },
    onError: (err) =>
      setTokenError(err instanceof Error ? err.message : isId ? "Gagal mencabut token API." : "Failed to revoke API token.")
  })

  const handleRunPitQuery = async () => {
    const asOfClean = pitAsOf.trim()
    const ids = parseCsvIds(pitIdsRaw)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(asOfClean)) {
      setPitResult(null)
      setPitError(isId ? "Tanggal cutoff harus berformat YYYY-MM-DD." : "Cutoff date must be formatted as YYYY-MM-DD.")
      return
    }
    if (ids.length === 0) {
      setPitResult(null)
      setPitError(isId ? "Masukkan minimal 1 series ID." : "Enter at least 1 series ID.")
      return
    }
    pitAbortRef.current?.abort()
    const controller = new AbortController()
    pitAbortRef.current = controller
    const timeoutId = window.setTimeout(() => controller.abort(), 20_000)
    setPitLoading(true)
    setPitError(null)
    try {
      const res = await watchApi.quantV1Pit(
        { asOf: asOfClean, ids },
        controller.signal
      )
      if (pitAbortRef.current === controller) {
        setPitResult(res)
        setPitError(null)
      }
    } catch (err) {
      if (pitAbortRef.current === controller) {
        setPitResult(null)
        const isAbort = err instanceof Error && err.name === "AbortError"
        setPitError(
          isAbort
            ? isId
              ? "Permintaan PIT melebihi batas waktu (20 detik). Coba kurangi jumlah seri atau ulangi."
              : "PIT query timed out (20s). Try fewer series or retry."
            : err instanceof Error && err.message
              ? err.message
              : isId
                ? "Kueri Point-in-Time gagal dijalankan."
                : "Point-in-Time query failed."
        )
      }
    } finally {
      window.clearTimeout(timeoutId)
      if (pitAbortRef.current === controller) {
        setPitLoading(false)
      }
    }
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
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="min-w-0 lg:col-span-6">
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
                disabled={!tokenName.trim() || selectedScopes.length === 0 || createTokenMut.isPending}
                onClick={() =>
                  createTokenMut.mutate({ name: tokenName.trim(), scopes: selectedScopes })
                }
              >
                <Plus size={13} />
                <span>{isId ? "Buat Token" : "Create"}</span>
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-[11px] text-[var(--ink-secondary)]">
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={scopeRead}
                  onChange={(e) => setScopeRead(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--accent-phi)]"
                />
                <code className="font-mono-num text-[10px] text-foreground">quant:read</code>
                <span className="text-[10px] text-[var(--ink-muted)]">(/series, /pit)</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={scopeExport}
                  onChange={(e) => setScopeExport(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--accent-phi)]"
                />
                <code className="font-mono-num text-[10px] text-foreground">quant:export</code>
                <span className="text-[10px] text-[var(--ink-muted)]">(/export, /ledger)</span>
              </label>
            </div>

            {tokenError && (
              <div className="rounded-[4px] border border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)] px-2.5 py-1.5 text-xs text-[var(--semantic-loss)]">
                {tokenError}
              </div>
            )}

            {newlyCreatedToken && (
              <div className="space-y-2 rounded-[6px] border border-[var(--accent-phi)] bg-[var(--accent-phi-soft)]/35 p-3">
                <div className="text-xs font-semibold text-[var(--accent-phi)]">
                  {isId
                    ? "Salin token ini sekarang. Token hanya ditampilkan satu kali."
                    : "Copy this token now. It will only be displayed once."}
                </div>
                <div className="flex items-center gap-2">
                  <code className="font-mono-num flex-1 overflow-x-auto rounded-[4px] border border-border bg-card px-2 py-1.5 text-[11px] text-foreground">
                    {newlyCreatedToken}
                  </code>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void onCopyText("new-token", newlyCreatedToken)}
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
                            {(tok.scopes ?? []).map((sc) => (
                              <Badge key={sc} variant="outline" className="font-mono-num text-[9px]">
                                {sc}
                              </Badge>
                            ))}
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
              {QUANT_EXPORT_PRESETS.map((pr) => (
                <Button
                  key={pr.id}
                  size="xs"
                  variant="outline"
                  onClick={() => setExportIdsRaw(pr.ids.join(","))}
                >
                  {isId ? pr.labelId : pr.labelEn}
                </Button>
              ))}
            </div>

            <SeriesPickerAutocomplete
              mode="multi"
              compact
              isId={isId}
              selectedIds={parseCsvIds(exportIdsRaw)}
              onChangeSelected={(ids) => setExportIdsRaw(ids.join(","))}
              placeholder={
                isId
                  ? "Cari & tambah seri katalog ke paket ekspor (maks 50)..."
                  : "Search & append catalog series to export bundle (max 50)..."
              }
            />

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
                className="font-mono-num h-8 whitespace-nowrap rounded-[4px] border border-border bg-secondary px-2 text-xs text-foreground"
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
        <Card className="min-w-0 lg:col-span-6">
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
                type="button"
                variant="phi"
                className="h-9 sm:col-span-3"
                disabled={pitLoading}
                onClick={() => void handleRunPitQuery()}
              >
                <Play size={13} />
                <span>{pitLoading ? (isId ? "Memuat..." : "Querying...") : "Query PIT"}</span>
              </Button>
            </div>

            {pitError && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)] px-2.5 py-1.5 text-xs text-[var(--semantic-loss)]">
                <span>{pitError}</span>
                <Button type="button" size="xs" variant="outline" onClick={() => void handleRunPitQuery()}>
                  {isId ? "Coba lagi" : "Retry"}
                </Button>
              </div>
            )}

            {pitResult && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono-num text-[var(--ink-muted)]">
                    as_of {pitResult.asOf} · {Object.keys(pitResult.series ?? {}).length}{" "}
                    {isId ? "seri" : "series"}
                  </span>
                  <div className="inline-flex rounded-[4px] border border-border bg-secondary p-0.5">
                    {(["table", "json"] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setPitViewMode(mode)}
                        className="font-mono-num cursor-pointer rounded-[3px] px-2 py-0.5 text-[10px]"
                        style={
                          pitViewMode === mode
                            ? { background: "var(--accent-phi-soft)", color: "var(--accent-phi)" }
                            : { color: "var(--ink-secondary)" }
                        }
                      >
                        {mode === "table" ? (isId ? "Tabel" : "Table") : "JSON"}
                      </button>
                    ))}
                  </div>
                </div>

                {pitViewMode === "json" ? (
                  <pre className="font-mono-num max-h-72 overflow-auto rounded-[6px] border border-border bg-secondary/45 p-3 text-[11px] leading-relaxed text-foreground">
                    <code>{JSON.stringify(pitResult, null, 2)}</code>
                  </pre>
                ) : Object.keys(pitResult.series ?? {}).length === 0 ? (
                  <div className="rounded-[5px] border border-dashed border-border bg-secondary/25 px-3 py-4 text-center text-xs text-[var(--ink-muted)]">
                    {isId
                      ? "Tidak ada observasi PIT yang tersedia pada tanggal cutoff tersebut."
                      : "No point-in-time observations found for that cutoff date."}
                  </div>
                ) : (
                  <div className="max-w-full overflow-x-auto rounded-[6px] border border-border">
                    <table className="w-full table-auto border-collapse text-xs">
                      <thead>
                        <tr className="font-mono-num border-b border-border bg-secondary/45 text-[10px] text-[var(--ink-muted)] uppercase">
                          <th className="px-2 py-1.5 text-left">Series ID</th>
                          <th className="px-1.5 py-1.5 text-right">Lag</th>
                          <th className="px-1.5 py-1.5 text-left">Latest Obs</th>
                          <th className="px-1.5 py-1.5 text-right">Value</th>
                          <th className="px-2 py-1.5 text-right">Vintage</th>
                        </tr>
                      </thead>
                      <tbody className="font-mono-num divide-y divide-border/60 text-[11px]">
                        {Object.entries(pitResult.series ?? {}).map(([sid, entry]) => (
                          <tr key={sid}>
                            <td className="max-w-[155px] truncate px-2 py-1.5 font-semibold text-foreground" title={sid}>{sid}</td>
                            <td className="whitespace-nowrap px-1.5 py-1.5 text-right text-[var(--ink-muted)]">{entry.publicationLagDays}D</td>
                            <td className="whitespace-nowrap px-1.5 py-1.5 text-[var(--ink-secondary)]">{entry.latest ? entry.latest.ts.slice(0, 10) : "—"}</td>
                            <td className="whitespace-nowrap px-1.5 py-1.5 text-right font-semibold text-foreground">{entry.latest ? formatNumber(entry.latest.value, 3) : "—"}</td>
                            <td className="whitespace-nowrap px-2 py-1.5 text-right">
                              <Badge variant={entry.latest?.vintage === "first" ? "phi" : "secondary"}>{entry.latest?.vintage ?? "none"}</Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="min-w-0 lg:col-span-6">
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
              onClick={() => void onCopyText("python-snippet", pythonSnippet)}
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
    </div>
  )
}
