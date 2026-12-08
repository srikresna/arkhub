import { BookOpen, Compass, FileCsv } from "@phosphor-icons/react"
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts"
import type { WatchTimezone } from "@phark/shared"
import type { WatchSeriesHistoryResponse } from "@/lib/api"
import { downloadTextFile, rowsToCsv } from "@/lib/auditReceipts"
import { formatCompactTick, formatMetricValue, formatTimestamp } from "@/lib/format"
import { ChartTooltip, RECHARTS_LINE_CURSOR } from "@/components/charts/ChartTooltip"
import { getSeriesBeginnerGuide, humanizeUnitText } from "./seriesEducation"

export interface StructuredGuideSection {
  readonly kind: "meaning" | "how_to_read" | "note"
  readonly label: string
  readonly body: string
}

const GUIDE_MARKER_RE = /\[(MEANING|HOW TO READ|ARTI DATA|CARA BACA)\]\s*/gi

export function parseStructuredGuideText(
  raw: string,
  isId = false
): readonly StructuredGuideSection[] {
  const trimmed = raw.trim()
  if (!trimmed) return []
  const matches = Array.from(trimmed.matchAll(GUIDE_MARKER_RE))
  if (matches.length === 0) {
    return [{ kind: "note", label: isId ? "Catatan" : "Note", body: trimmed }]
  }
  const sections: StructuredGuideSection[] = []
  const prefix = trimmed.slice(0, matches[0].index ?? 0).trim()
  if (prefix) {
    sections.push({ kind: "note", label: isId ? "Ringkasan" : "Summary", body: prefix })
  }
  for (let i = 0; i < matches.length; i += 1) {
    const m = matches[i]
    const marker = (m[1] ?? "").toUpperCase()
    const start = (m.index ?? 0) + m[0].length
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? trimmed.length) : trimmed.length
    const body = trimmed.slice(start, end).replace(/^[:\s-]+/, "").trim()
    if (!body) continue
    const isMeaning = marker === "MEANING" || marker === "ARTI DATA"
    sections.push({
      kind: isMeaning ? "meaning" : "how_to_read",
      label: isMeaning
        ? isId
          ? "Arti Data"
          : "Meaning"
        : isId
          ? "Cara Membaca"
          : "How to Read",
      body
    })
  }
  return sections
}

interface ProvenanceSeriesViewProps {
  readonly seriesId: string
  readonly isId: boolean
  readonly timezone: WatchTimezone
  readonly vintage: string
  readonly onChangeVintage: (v: string) => void
  readonly isLoading: boolean
  readonly isError?: boolean
  readonly onRetry?: () => void
  readonly data: WatchSeriesHistoryResponse | undefined
}

export function ProvenanceSeriesView({
  seriesId,
  isId,
  timezone,
  vintage,
  onChangeVintage,
  isLoading,
  isError = false,
  onRetry,
  data
}: ProvenanceSeriesViewProps) {
  const seriesGuide = getSeriesBeginnerGuide(seriesId, data?.meta)
  const latestSeriesPoint = data && data.points.length > 0 ? data.points[data.points.length - 1] : null
  const meaningRaw = isId ? seriesGuide.explainsId : seriesGuide.explainsEn
  const readRaw = isId ? seriesGuide.readId : seriesGuide.readEn
  const meaningSections = parseStructuredGuideText(meaningRaw, isId)
  const readSections = parseStructuredGuideText(readRaw, isId)
  const meaningBody = meaningSections.map((s) => s.body).join(" ")
  const readBody = readSections.map((s) => s.body).join(" ")
  const resolvedName = data?.meta?.name?.trim() || seriesId
  const resolvedSource =
    data?.meta?.primarySource?.trim() ||
    latestSeriesPoint?.source?.trim() ||
    (isId ? "Sumber Resmi" : "Official Source")
  const resolvedFreq = data?.meta?.freq?.trim() || "-"
  const resolvedUnit = humanizeUnitText(data?.meta?.unit, seriesId) || (isId ? "Indeks" : "Index")
  const availableVintages =
    data?.availableVintages && data.availableVintages.length > 0
      ? data.availableVintages
      : ["realtime"]

  const handleExportCsv = () => {
    if (!data || data.points.length === 0) return
    const csv = rowsToCsv(
      ["series_id", "ts", "value", "vintage_ts", "source", "fetched_at"],
      data.points.map((pt) => [pt.seriesId, pt.ts, pt.value, pt.vintageTs, pt.source, pt.fetchedAt ?? ""])
    )
    downloadTextFile(
      `${seriesId.replace(/[^a-zA-Z0-9_-]/g, "_")}_${vintage}.csv`,
      csv,
      "text/csv;charset=utf-8"
    )
  }

  return (
    <div className="mt-4 min-w-0 space-y-4">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <section
          className="space-y-1 rounded-[5px] p-3 text-[11px] leading-relaxed"
          style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-subtle)" }}
        >
          <div className="flex items-center gap-1.5">
            <BookOpen size={13} className="shrink-0" style={{ color: "var(--accent-phi)" }} />
            <span
              className="font-mono-num text-[10px] font-semibold tracking-wider uppercase"
              style={{ color: "var(--accent-phi)" }}
            >
              {isId ? "Arti Data" : "Meaning"}
            </span>
          </div>
          <div className="text-xs font-semibold" style={{ color: "var(--ink-primary)" }}>
            {isId ? "Apa yang dijelaskan seri ini" : "What this series explains"}
          </div>
          <p style={{ color: "var(--ink-secondary)" }}>{meaningBody}</p>
        </section>

        <section
          className="space-y-1 rounded-[5px] p-3 text-[11px] leading-relaxed"
          style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-subtle)" }}
        >
          <div className="flex items-center gap-1.5">
            <Compass size={13} className="shrink-0" style={{ color: "var(--semantic-profit)" }} />
            <span
              className="font-mono-num text-[10px] font-semibold tracking-wider uppercase"
              style={{ color: "var(--semantic-profit)" }}
            >
              {isId ? "Cara Membaca" : "How to Read"}
            </span>
          </div>
          <div className="text-xs font-semibold" style={{ color: "var(--ink-primary)" }}>
            {isId ? "Panduan Pemula" : "Beginner Guide"}
          </div>
          <p style={{ color: "var(--ink-secondary)" }}>{readBody}</p>
        </section>
      </div>

      {isLoading && (
        <div className="text-xs" style={{ color: "var(--ink-muted)" }}>
          {isId ? "Memuat histori observasi seri..." : "Loading series history..."}
        </div>
      )}

      {!isLoading && (data || latestSeriesPoint) && (
        <div className="hairline-subtle grid grid-cols-2 gap-2.5 p-3 text-xs sm:grid-cols-5">
          <div className="col-span-2 min-w-0 sm:col-span-2">
            <div style={{ color: "var(--ink-muted)" }}>{isId ? "Nama Seri Resmi" : "Official Series Name"}</div>
            <div className="font-medium break-words">{resolvedName}</div>
          </div>
          <div className="min-w-0">
            <div style={{ color: "var(--ink-muted)" }}>{isId ? "Nilai & Tanggal Terakhir" : "Latest Value & Date"}</div>
            <div className="font-mono-num font-semibold" style={{ color: "var(--accent-phi)" }}>
              {latestSeriesPoint
                ? formatMetricValue(latestSeriesPoint.value, {
                    unit: data?.meta?.unit,
                    decimals: 3,
                    seriesId
                  })
                : "-"}
            </div>
            <div className="font-mono-num text-[10px]" style={{ color: "var(--ink-muted)" }}>
              {latestSeriesPoint ? latestSeriesPoint.ts : isId ? "Belum ada data" : "No observations"}
            </div>
          </div>
          <div className="min-w-0">
            <div style={{ color: "var(--ink-muted)" }}>{isId ? "Sumber / Frek / Unit" : "Source / Freq / Unit"}</div>
            <div className="font-mono-num break-words">{resolvedSource}</div>
            <div className="font-mono-num text-[10px]" style={{ color: "var(--ink-muted)" }}>
              {resolvedFreq} · {resolvedUnit}
            </div>
          </div>
          <div className="min-w-0">
            <div style={{ color: "var(--ink-muted)" }}>Vintage</div>
            <select
              value={vintage}
              onChange={(e) => onChangeVintage(e.target.value)}
              className="font-mono-num mt-0.5 w-full rounded-[4px] px-1.5 py-0.5 text-xs"
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
                color: "var(--ink-primary)"
              }}
            >
              {availableVintages.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {!isLoading && !isError && (!data || data.points.length === 0) && (
        <div
          className="space-y-2 rounded-[5px] p-3 text-xs leading-relaxed"
          style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-subtle)" }}
        >
          <div className="font-semibold" style={{ color: "var(--ink-primary)" }}>
            {isId
              ? `Observasi historis untuk ${seriesId} belum tersedia pada vintage "${vintage}".`
              : `No historical observations available for ${seriesId} under vintage "${vintage}".`}
          </div>
          <p className="text-[11px]" style={{ color: "var(--ink-secondary)" }}>
            {vintage !== "realtime"
              ? isId
                ? "Penyebab: arsip revisi (vintage) yang dipilih belum memiliki snapshot tersimpan. Langkah berikutnya: alihkan pemilih Vintage kembali ke realtime atau pilih tanggal vintage lain."
                : "Cause: the selected historical vintage has no stored snapshot for this series. Next step: switch the Vintage selector back to realtime or choose another vintage date."
              : isId
                ? "Penyebab: sumber data belum merilis histori untuk seri ini atau jadwal sinkronisasi berikutnya belum berjalan. Langkah berikutnya: muat ulang data atau periksa status fetcher di panel Kesehatan Data."
                : "Cause: the upstream provider has not released history for this series yet or the next ingestion cycle is still pending. Next step: reload this series or inspect fetcher status in the Data Health drawer."}
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {vintage !== "realtime" && (
              <button
                type="button"
                onClick={() => onChangeVintage("realtime")}
                className="font-mono-num cursor-pointer rounded-[4px] px-2.5 py-1 text-[11px] font-semibold hover:opacity-85"
                style={{ background: "var(--accent-phi-soft)", border: "1px solid var(--accent-phi)", color: "var(--accent-phi)" }}
              >
                {isId ? "Gunakan Vintage Realtime" : "Switch to Realtime Vintage"}
              </button>
            )}
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="font-mono-num cursor-pointer rounded-[4px] px-2.5 py-1 text-[11px] font-semibold hover:opacity-85"
                style={{ background: "var(--bg-surface)", border: "1px solid var(--border-strong)", color: "var(--ink-primary)" }}
              >
                {isId ? "Muat Ulang Seri" : "Reload Series"}
              </button>
            )}
          </div>
        </div>
      )}

      {data && data.points.length > 0 && (
        <>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex cursor-pointer items-center gap-1 rounded-[4px] px-2.5 py-1 text-[11px] font-medium hover:opacity-85"
              style={{
                background: "var(--bg-subtle)",
                border: "1px solid var(--border-subtle)",
                color: "var(--ink-primary)"
              }}
            >
              <FileCsv size={12} />
              <span>{isId ? `Unduh CSV (${data.points.length} baris)` : `Download CSV (${data.points.length} rows)`}</span>
            </button>
          </div>

          <div className="hairline-subtle h-56 p-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={[...data.points]}>
                <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                <XAxis dataKey="ts" tick={{ fill: "var(--ink-muted)", fontSize: 10 }} minTickGap={30} />
                <YAxis
                  tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                  tickFormatter={(v: number) => formatCompactTick(v, data.meta?.unit, seriesId)}
                  width={64}
                  padding={{ top: 8, bottom: 10 }}
                  domain={["auto", "auto"]}
                />
                <Tooltip
                  content={
                    <ChartTooltip
                      valueFormatter={(v) =>
                        typeof v === "number"
                          ? formatMetricValue(v, { unit: data.meta?.unit, decimals: 3, seriesId })
                          : String(v)
                      }
                    />
                  }
                  cursor={RECHARTS_LINE_CURSOR}
                />
                <Line
                  type="monotone"
                  dataKey="value"
                  name={data.meta?.name ?? seriesId}
                  stroke="var(--accent-phi)"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr style={{ borderBottom: "1px solid var(--border-subtle)", color: "var(--ink-muted)" }}>
                  <th className="py-1.5 pr-2">{isId ? "Tanggal" : "Date"}</th>
                  <th className="py-1.5 pr-2">{isId ? "Nilai" : "Value"}</th>
                  <th className="py-1.5 pr-2">{isId ? "Sumber" : "Source"}</th>
                  <th className="py-1.5">{isId ? "Ditarik" : "Fetched"}</th>
                </tr>
              </thead>
              <tbody className="font-mono-num">
                {[...data.points].reverse().slice(0, 40).map((pt) => (
                  <tr key={`${pt.ts}-${pt.vintageTs}`} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                    <td className="py-1.5 pr-2 whitespace-nowrap">{pt.ts}</td>
                    <td className="py-1.5 pr-2 font-semibold">
                      {formatMetricValue(pt.value, { unit: data.meta?.unit, decimals: 3, seriesId })}
                    </td>
                    <td className="py-1.5 pr-2">{pt.source}</td>
                    <td className="py-1.5">{formatTimestamp(pt.fetchedAt, timezone)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
