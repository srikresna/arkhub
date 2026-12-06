import { useEffect, useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowRight, Database, FileCsv, MagnifyingGlass } from "@phosphor-icons/react"
import { watchApi, type WatchCatalogDomainItem, type WatchDomainRawRow } from "@/lib/api"
import { downloadTextFile, rowsToCsv } from "@/lib/auditReceipts"
import { humanizeStatusToken } from "@/lib/format"
import type { PageId } from "@/lib/navigation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import {
  DOMAIN_TO_PAGE,
  formatDomainEntityLabel,
  getHumanDomainLabel
} from "./catalogMetadata"

interface CatalogDomainDrawerProps {
  readonly domain: WatchCatalogDomainItem | null
  readonly isId: boolean
  readonly onClose: () => void
  readonly onNavigatePage: (page: PageId) => void
}

function formatCellValue(v: unknown): string {
  if (v === null || v === undefined) return "—"
  if (typeof v === "number") {
    return Number.isFinite(v)
      ? Math.abs(v) >= 1000
        ? v.toLocaleString("en-US", { maximumFractionDigits: 2 })
        : v.toFixed(Math.abs(v) < 10 ? 3 : 2)
      : "—"
  }
  if (typeof v === "boolean") return v ? "true" : "false"
  if (typeof v === "object") return JSON.stringify(v).slice(0, 64)
  return String(v).slice(0, 64)
}

export function CatalogDomainDrawer({
  domain,
  isId,
  onClose,
  onNavigatePage
}: CatalogDomainDrawerProps) {
  const [entityFilter, setEntityFilter] = useState("")
  const [search, setSearch] = useState("")

  const domainKey = domain?.domain ?? ""
  useEffect(() => {
    setEntityFilter("")
    setSearch("")
  }, [domainKey])
  const domainQuery = useQuery({
    queryKey: ["watch", "catalog-domain-raw", domainKey, entityFilter],
    queryFn: async ({ signal }) => {
      if (domainKey === "news_intel") {
        const res = await watchApi.news(entityFilter || undefined, 200, signal)
        const entitiesSet = new Set<string>()
        const rows: WatchDomainRawRow[] = res.articles.map((art) => {
          const primaryAsset = art.assetsJson[0] ?? art.source
          for (const sym of art.assetsJson) {
            if (sym) entitiesSet.add(sym)
          }
          return {
            domain: "news_intel",
            entityKey: primaryAsset,
            recordTs: art.publishedAt,
            subKey: art.impactLevel ?? "NEWS",
            source: art.source,
            fetchedAt: res.asOfUtc,
            payloadJson: {
              title: art.title,
              source: art.source,
              sentiment: art.sentimentScore,
              impact: art.impactLevel,
              assets: art.assetsJson.join(", "),
              summary: art.summary
            }
          }
        })
        return {
          domain: "news_intel",
          entityKey: entityFilter || null,
          availableEntities: Array.from(entitiesSet).sort(),
          summary: res.velocity,
          summaryAsOfUtc: res.asOfUtc,
          rawCount: rows.length,
          rawRows: rows
        }
      }
      return watchApi.flowDomain(domainKey, entityFilter || undefined, 500, { signal })
    },
    enabled: Boolean(domainKey),
    staleTime: 60_000
  })

  const rawRows = domainQuery.data?.rawRows ?? []
  const entities = domainQuery.data?.availableEntities ?? []

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return rawRows
    return rawRows.filter(
      (r) =>
        r.entityKey.toLowerCase().includes(q) ||
        r.recordTs.toLowerCase().includes(q) ||
        r.subKey.toLowerCase().includes(q) ||
        JSON.stringify(r.payloadJson).toLowerCase().includes(q)
    )
  }, [rawRows, search])

  const payloadColumns = useMemo(() => {
    const keys = new Set<string>()
    for (const row of filteredRows.slice(0, 40)) {
      for (const k of Object.keys(row.payloadJson ?? {})) {
        if (keys.size >= 8) break
        keys.add(k)
      }
      if (keys.size >= 8) break
    }
    return Array.from(keys)
  }, [filteredRows])

  const targetPage = domain ? DOMAIN_TO_PAGE[domain.domain] : undefined

  const handleDownloadCsv = () => {
    if (!domain || filteredRows.length === 0) return
    const allPayloadKeys = Array.from(
      new Set(filteredRows.flatMap((r) => Object.keys(r.payloadJson ?? {})))
    ).slice(0, 24)
    const headers = ["record_ts", "entity_key", "sub_key", "source", ...allPayloadKeys]
    const csvRows = filteredRows.map((r) => [
      r.recordTs,
      r.entityKey,
      r.subKey,
      r.source,
      ...allPayloadKeys.map((k) => {
        const val = r.payloadJson?.[k]
        if (val === null || val === undefined) return ""
        if (typeof val === "number" || typeof val === "string") return val
        if (typeof val === "boolean") return val ? "true" : "false"
        return JSON.stringify(val)
      })
    ])
    const csv = rowsToCsv(headers, csvRows)
    downloadTextFile(`arkwatch-domain-${domain.domain}.csv`, csv, "text/csv;charset=utf-8")
  }

  return (
    <Sheet
      open={Boolean(domain)}
      onOpenChange={(open) => {
        if (!open) {
          setEntityFilter("")
          setSearch("")
          onClose()
        }
      }}
    >
      <SheetContent
        side="right"
        className="w-full max-w-[calc(100vw-0.5rem)] p-0 sm:max-w-3xl"
      >
        <SheetHeader className="border-b border-border px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-8">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <Database size={16} className="shrink-0 text-[var(--accent-phi)]" />
              <SheetTitle className="text-sm">
                {domain ? getHumanDomainLabel(domain, isId) : ""}
              </SheetTitle>
              {domain && <Badge variant="outline">{humanizeStatusToken(domain.category)}</Badge>}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                size="xs"
                variant="outline"
                disabled={filteredRows.length === 0}
                onClick={handleDownloadCsv}
                className="gap-1"
              >
                <FileCsv size={12} />
                <span>Download CSV ({filteredRows.length})</span>
              </Button>
              {targetPage && (
                <Button
                  size="xs"
                  variant="phi"
                  onClick={() => {
                    setEntityFilter("")
                    setSearch("")
                    onClose()
                    onNavigatePage(targetPage)
                  }}
                  className="gap-1"
                >
                  <span>{isId ? "Buka Halaman / Desk" : "Open Page / Desk"}</span>
                  <ArrowRight size={11} />
                </Button>
              )}
            </div>
          </div>
          <SheetDescription className="font-mono-num text-[11px]">
            {domain
              ? `${domain.rowCount.toLocaleString("en-US")} total rows · ${domain.entityCount} entities · latest ${domain.latestTs ?? "—"}`
              : ""}
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-secondary/25 px-5 py-2.5">
          <select
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            aria-label={isId ? "Filter entitas domain" : "Filter domain entity"}
            className="font-mono-num h-8 max-w-[200px] rounded-[4px] border border-border bg-card px-2 text-xs text-foreground"
          >
            <option value="">
              {isId ? `Semua Entitas (${entities.length})` : `All Entities (${entities.length})`}
            </option>
            {entities.map((ent) => (
              <option key={ent} value={ent}>
                {formatDomainEntityLabel(domainKey, ent)}
              </option>
            ))}
          </select>

          <div className="relative min-w-[180px] flex-1">
            <MagnifyingGlass
              size={13}
              className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[var(--ink-muted)]"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isId ? "Saring baris mentah..." : "Filter raw rows..."}
              className="h-8 pl-8 text-xs"
            />
          </div>

          <Badge variant="secondary" className="font-mono-num text-[10px]">
            {filteredRows.length} / {domainQuery.data?.rawCount ?? filteredRows.length} rows
          </Badge>
        </div>

        <div className="min-h-0 flex-1 overflow-auto p-4">
          {domainQuery.isPending ? (
            <div className="space-y-2">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-64 w-full" />
            </div>
          ) : domainQuery.isError ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[var(--semantic-loss)]/40 bg-[var(--semantic-loss-soft)] p-4 text-xs text-[var(--semantic-loss)]">
              <span>
                {isId ? "Gagal memuat baris mentah domain." : "Failed to load raw domain rows."}
              </span>
              <Button variant="outline" size="xs" onClick={() => void domainQuery.refetch()}>
                {isId ? "Coba Lagi" : "Retry"}
              </Button>
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="rounded-[6px] border border-dashed border-border p-8 text-center text-xs text-[var(--ink-muted)]">
              {isId ? "Tidak ada baris mentah ditemukan." : "No raw rows found for this filter."}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-[5px] border border-border">
              <table className="w-full border-collapse text-left text-[11px]">
                <thead>
                  <tr className="font-mono-num border-b border-border bg-secondary/70 text-[10px] text-[var(--ink-muted)] uppercase">
                    <th className="px-2.5 py-1.5 whitespace-nowrap">Date</th>
                    <th className="px-2 py-1.5 whitespace-nowrap">Entity</th>
                    <th className="px-2 py-1.5 whitespace-nowrap">SubKey</th>
                    {payloadColumns.map((col) => (
                      <th key={col} className="px-2 py-1.5 whitespace-nowrap">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="font-mono-num divide-y divide-border/60">
                  {filteredRows.slice(0, 200).map((row, idx) => (
                    <tr key={`${row.recordTs}-${row.entityKey}-${row.subKey}-${idx}`} className="hover:bg-secondary/40">
                      <td className="px-2.5 py-1.5 whitespace-nowrap text-foreground">
                        {row.recordTs.slice(0, 10)}
                      </td>
                      <td className="px-2 py-1.5 whitespace-nowrap font-semibold text-[var(--accent-phi)]">
                        {formatDomainEntityLabel(domainKey, row.entityKey)}
                      </td>
                      <td className="px-2 py-1.5 whitespace-nowrap text-[var(--ink-muted)]">
                        {row.subKey || "—"}
                      </td>
                      {payloadColumns.map((col) => (
                        <td key={col} className="px-2 py-1.5 whitespace-nowrap text-[var(--ink-secondary)]">
                          {formatCellValue(row.payloadJson?.[col])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
